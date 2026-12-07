"use client";

import { AlertCircle, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface ErrorPayload {
  error?: {
    message?: string;
  };
}

export function RegisterForm() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [includeProfile, setIncludeProfile] = useState(true);
  const [birthDate, setBirthDate] = useState("");
  const [sex, setSex] = useState<"MALE" | "FEMALE" | "OTHER">("FEMALE");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [bloodType, setBloodType] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setPending(true);

    try {
      const payload = {
        fullName,
        email,
        password,
        ...(includeProfile
          ? {
              patientProfile: {
                birthDate,
                sex,
                phone: phone || undefined,
                address: address || undefined,
                bloodType: bloodType || undefined,
                emergencyContactName: emergencyContactName || undefined,
                emergencyContactPhone: emergencyContactPhone || undefined,
              },
            }
          : {}),
      };

      const response = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorBody = (await response.json().catch(() => ({}))) as ErrorPayload;
        setErrorMessage(errorBody.error?.message ?? "Registration failed");
        return;
      }

      router.push("/citizen");
      router.refresh();
    } catch {
      setErrorMessage("Network error while creating account");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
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

      <div className="space-y-1.5">
        <label
          htmlFor="reg-full-name"
          className="block font-label text-xs font-semibold text-on-surface"
        >
          Full name
        </label>
        <input
          id="reg-full-name"
          name="fullName"
          type="text"
          required
          minLength={2}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Juan Dela Cruz"
          className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 text-sm text-on-surface placeholder:text-outline focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary-container/30"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="reg-email"
            className="block font-label text-xs font-semibold text-on-surface"
          >
            Email address
          </label>
          <input
            id="reg-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary-container/30"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="reg-password"
            className="block font-label text-xs font-semibold text-on-surface"
          >
            Password (8+ characters)
          </label>
          <input
            id="reg-password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary-container/30"
          />
        </div>
      </div>

      <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-outline-variant/60 bg-surface-container-low/70 px-3.5 py-3 text-xs font-medium text-on-surface">
        <input
          type="checkbox"
          checked={includeProfile}
          onChange={(e) => setIncludeProfile(e.target.checked)}
          className="h-4 w-4 accent-primary-container"
        />
        <span>
          Create my basic patient profile now (uncheck if claiming a BHW walk-in code later)
        </span>
      </label>

      {includeProfile ? (
        <div className="space-y-3 rounded-2xl border border-outline-variant/50 bg-surface-container-low/50 p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label
                htmlFor="reg-birth-date"
                className="block font-label text-xs font-semibold text-on-surface"
              >
                Birth date
              </label>
              <input
                id="reg-birth-date"
                type="date"
                required
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/30"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="reg-sex"
                className="block font-label text-xs font-semibold text-on-surface"
              >
                Sex
              </label>
              <select
                id="reg-sex"
                value={sex}
                onChange={(e) => setSex(e.target.value as "MALE" | "FEMALE" | "OTHER")}
                className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/30"
              >
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="reg-blood-type"
                className="block font-label text-xs font-semibold text-on-surface"
              >
                Blood type
              </label>
              <input
                id="reg-blood-type"
                type="text"
                placeholder="O+"
                value={bloodType}
                onChange={(e) => setBloodType(e.target.value)}
                className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/30"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="reg-phone"
                className="block font-label text-xs font-semibold text-on-surface"
              >
                Phone
              </label>
              <input
                id="reg-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+63917..."
                className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/30"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="reg-address"
                className="block font-label text-xs font-semibold text-on-surface"
              >
                Address
              </label>
              <input
                id="reg-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Purok 1, Brgy. Sala, Cabuyao"
                className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/30"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="reg-ec-name"
                className="block font-label text-xs font-semibold text-on-surface"
              >
                Emergency contact name
              </label>
              <input
                id="reg-ec-name"
                type="text"
                value={emergencyContactName}
                onChange={(e) => setEmergencyContactName(e.target.value)}
                className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/30"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="reg-ec-phone"
                className="block font-label text-xs font-semibold text-on-surface"
              >
                Emergency contact phone
              </label>
              <input
                id="reg-ec-phone"
                type="tel"
                value={emergencyContactPhone}
                onChange={(e) => setEmergencyContactPhone(e.target.value)}
                className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/30"
              />
            </div>
          </div>
        </div>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary-container px-5 py-3 font-label text-sm font-semibold text-on-primary shadow-xs transition-all hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60"
      >
        <UserPlus className="h-4 w-4" aria-hidden="true" />
        <span>{pending ? "Creating account..." : "Create citizen account"}</span>
      </button>
    </form>
  );
}
