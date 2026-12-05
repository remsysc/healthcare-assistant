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
    <div className="space-y-4">
      {errorMessage ? (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-xs font-medium text-red-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {issuedBanner ? (
        <section
          aria-live="polite"
          className="rounded-xl border border-teal-400 bg-teal-50 p-4 text-teal-950 shadow-xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-teal-800" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-bold">One-time walk-in claim code issued</h2>
                <p className="mt-0.5 text-xs text-teal-900">
                  Give this code to the patient for{" "}
                  <span className="font-mono font-bold">{issuedBanner.patientCode}</span>. It is
                  shown once and expires on{" "}
                  {new Date(issuedBanner.expiresAt).toLocaleDateString()}.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIssuedBanner(null)}
              aria-label="Dismiss claim code banner"
              className="rounded p-1 text-teal-800 hover:bg-teal-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <code className="rounded-lg border border-teal-300 bg-white px-3 py-1.5 font-mono text-base font-bold tracking-widest text-teal-950">
              {issuedBanner.claimCode}
            </code>
            <button
              type="button"
              onClick={() => handleCopyCode(issuedBanner.claimCode)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-700 bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              {copiedCode ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy code</span>
                </>
              )}
            </button>
          </div>
        </section>
      ) : null}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <h2 className="text-sm font-bold text-slate-900">Register walk-in patient</h2>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Creates an unclaimed patient record and issues a 7-day one-time claim code.
        </p>

        <form onSubmit={handleCreateWalkIn} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="walkin-full-name" className="block text-xs font-semibold text-slate-800">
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
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="walkin-birth-date" className="block text-xs font-semibold text-slate-800">
                Birth date
              </label>
              <input
                id="walkin-birth-date"
                type="date"
                required
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="walkin-sex" className="block text-xs font-semibold text-slate-800">
                Sex
              </label>
              <select
                id="walkin-sex"
                value={sex}
                onChange={(e) => setSex(e.target.value as "MALE" | "FEMALE" | "OTHER")}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              >
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="walkin-blood-type" className="block text-xs font-semibold text-slate-800">
                Blood type
              </label>
              <input
                id="walkin-blood-type"
                type="text"
                value={bloodType}
                onChange={(e) => setBloodType(e.target.value)}
                placeholder="O+"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="walkin-phone" className="block text-xs font-semibold text-slate-800">
                Phone
              </label>
              <input
                id="walkin-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+63917..."
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="walkin-address" className="block text-xs font-semibold text-slate-800">
                Address
              </label>
              <input
                id="walkin-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Purok 3, Barangay San Isidro"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="walkin-allergies" className="block text-xs font-semibold text-slate-800">
                Allergies (comma-separated)
              </label>
              <input
                id="walkin-allergies"
                type="text"
                value={allergiesText}
                onChange={(e) => setAllergiesText(e.target.value)}
                placeholder="Penicillin, Sulfa"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="walkin-conditions" className="block text-xs font-semibold text-slate-800">
                Chronic conditions
              </label>
              <input
                id="walkin-conditions"
                type="text"
                value={conditionsText}
                onChange={(e) => setConditionsText(e.target.value)}
                placeholder="Hypertension"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="walkin-ec-name" className="block text-xs font-semibold text-slate-800">
                Emergency contact
              </label>
              <input
                id="walkin-ec-name"
                type="text"
                value={emergencyContactName}
                onChange={(e) => setEmergencyContactName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="walkin-ec-phone" className="block text-xs font-semibold text-slate-800">
                Emergency phone
              </label>
              <input
                id="walkin-ec-phone"
                type="tel"
                value={emergencyContactPhone}
                onChange={(e) => setEmergencyContactPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={pendingCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{pendingCreate ? "Registering..." : "Register walk-in & issue claim code"}</span>
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900">Recent patient profiles</h2>
        <p className="mt-1 text-xs text-slate-600">
          Reissue expiring 7-day claim codes for unclaimed walk-in records or update clinical details.
        </p>

        <div className="mt-3 space-y-2.5">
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
                className="rounded-lg border border-slate-200 bg-slate-50 p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-slate-200 px-2 py-0.5 font-mono text-xs font-bold text-slate-900">
                      {patient.patientCode}
                    </span>
                    <span className="text-sm font-semibold text-slate-900">
                      {patient.fullName}
                    </span>
                    <span className="text-xs text-slate-600">
                      {patient.sex} {patient.bloodType ? `• ${patient.bloodType}` : ""}
                    </span>
                    {claimState === "CLAIMED" ? (
                      <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                        Claimed
                      </span>
                    ) : claimState === "CLAIM_CODE_ACTIVE" ? (
                      <span className="rounded-full border border-teal-300 bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-900">
                        Claim code active
                      </span>
                    ) : (
                      <span className="rounded-full border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700">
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
                        className="inline-flex items-center gap-1 rounded-lg border border-teal-700 bg-white px-2.5 py-1 text-xs font-semibold text-teal-800 transition hover:bg-teal-50 disabled:opacity-60"
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                        <span>
                          {reissuingId === patient.id ? "Issuing..." : "Reissue claim code"}
                        </span>
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => (isEditing ? setEditingId(null) : startEditing(patient))}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      <span>{isEditing ? "Cancel" : "Edit profile"}</span>
                    </button>
                  </div>
                </div>

                {patient.allergies.length > 0 ? (
                  <div className="mt-2 inline-flex items-center gap-1.5 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-950">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                    <span>Allergies: {patient.allergies.join(", ")}</span>
                  </div>
                ) : null}

                {isEditing ? (
                  <form
                    onSubmit={(e) => handleSaveEdit(e, patient.id)}
                    className="mt-3 space-y-2.5 border-t border-slate-200 pt-3"
                  >
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      <input
                        type="text"
                        required
                        aria-label="Edit full name"
                        value={editFullName}
                        onChange={(e) => setEditFullName(e.target.value)}
                        placeholder="Full name"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                      <input
                        type="text"
                        aria-label="Edit blood type"
                        value={editBloodType}
                        onChange={(e) => setEditBloodType(e.target.value)}
                        placeholder="Blood type"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                      <input
                        type="tel"
                        aria-label="Edit phone"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        placeholder="Phone"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      <input
                        type="text"
                        aria-label="Edit address"
                        value={editAddress}
                        onChange={(e) => setEditAddress(e.target.value)}
                        placeholder="Address"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                      <input
                        type="text"
                        aria-label="Edit allergies"
                        value={editAllergies}
                        onChange={(e) => setEditAllergies(e.target.value)}
                        placeholder="Allergies (comma-separated)"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                      <input
                        type="text"
                        aria-label="Edit chronic conditions"
                        value={editConditions}
                        onChange={(e) => setEditConditions(e.target.value)}
                        placeholder="Chronic conditions"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <input
                        type="text"
                        aria-label="Edit emergency contact name"
                        value={editEcName}
                        onChange={(e) => setEditEcName(e.target.value)}
                        placeholder="Emergency contact name"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                      <input
                        type="tel"
                        aria-label="Edit emergency contact phone"
                        value={editEcPhone}
                        onChange={(e) => setEditEcPhone(e.target.value)}
                        placeholder="Emergency contact phone"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={pendingEdit}
                      className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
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
