"use client";

import {
  AlertTriangle,
  CheckCircle2,
  HeartPulse,
  Plus,
  Stethoscope,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

interface PatientSummary {
  id: string;
  patientCode: string;
  fullName: string;
  allergies: string[];
  chronicConditions: string[];
}

interface ActiveAppointment {
  id: string;
  status: string;
  reason: string;
  scheduledAt: string;
  patient: {
    id: string;
    patientCode: string;
    fullName: string;
  };
}

interface DraftMedicationItem {
  medicationName: string;
  dosage: string;
  frequency: string;
  scheduleTimes: string;
  instructions: string;
  reminderEnabled: boolean;
}

export function ProfessionalConsultationPanel({
  patients,
}: {
  patients: PatientSummary[];
}) {
  const [appointments, setAppointments] = useState<ActiveAppointment[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState(
    patients[0]?.id ?? ""
  );
  const [patientAdherence, setPatientAdherence] = useState<{
    adherence7d: { adherenceRate: number; takenCount: number; totalCount: number };
    adherence30d: { adherenceRate: number; takenCount: number; totalCount: number };
  } | null>(null);
  const [patientPrescriptions, setPatientPrescriptions] = useState<
    Array<{
      id: string;
      referenceCode: string;
      status: string;
      issuedAt: string;
      items: Array<{ id: string; medicationName: string; dosage: string }>;
    }>
  >([]);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState("");
  const [bpSystolic, setBpSystolic] = useState("");
  const [bpDiastolic, setBpDiastolic] = useState("");
  const [tempC, setTempC] = useState("");
  const [heartRate, setHeartRate] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [includePrescription, setIncludePrescription] = useState(true);
  const [rxNotes, setRxNotes] = useState("");
  const [items, setItems] = useState<DraftMedicationItem[]>([
    {
      medicationName: "",
      dosage: "",
      frequency: "Once daily",
      scheduleTimes: "08:00",
      instructions: "",
      reminderEnabled: true,
    },
  ]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadInProgress = useCallback(async () => {
    try {
      const response = await fetch("/api/v1/appointments?status=IN_PROGRESS");
      const data = (await response.json()) as {
        appointments?: ActiveAppointment[];
      };
      if (response.ok) {
        setAppointments(data.appointments ?? []);
      }
    } catch {
      setError("Network error while loading active appointments.");
    }
  }, []);

  useEffect(() => {
    void loadInProgress();
    const handleRefresh = () => {
      void loadInProgress();
    };
    window.addEventListener("bhc:appointments-updated", handleRefresh);
    return () => {
      window.removeEventListener("bhc:appointments-updated", handleRefresh);
    };
  }, [loadInProgress]);

  const loadPatientContext = useCallback(async (patientId: string) => {
    if (!patientId) {
      setPatientAdherence(null);
      setPatientPrescriptions([]);
      return;
    }
    try {
      const res = await fetch(`/api/v1/patients/${patientId}`);
      if (!res.ok) {
        return;
      }
      const data = (await res.json()) as {
        adherence?: {
          adherence7d: { adherenceRate: number; takenCount: number; totalCount: number };
          adherence30d: { adherenceRate: number; takenCount: number; totalCount: number };
        };
        prescriptions?: Array<{
          id: string;
          referenceCode: string;
          status: string;
          issuedAt: string;
          items: Array<{ id: string; medicationName: string; dosage: string }>;
        }>;
      };
      setPatientAdherence(data.adherence ?? null);
      setPatientPrescriptions(data.prescriptions ?? []);
    } catch {
      setPatientAdherence(null);
      setPatientPrescriptions([]);
    }
  }, []);

  useEffect(() => {
    void loadPatientContext(selectedPatientId);
  }, [selectedPatientId, loadPatientContext]);

  async function handleUpdatePrescriptionStatus(
    prescriptionId: string,
    status: "COMPLETED" | "REVOKED"
  ) {
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch(`/api/v1/prescriptions/${prescriptionId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        setError(data.error?.message ?? "Unable to update prescription.");
        return;
      }
      setFeedback(`Prescription marked ${status}.`);
      await loadPatientContext(selectedPatientId);
    } catch {
      setError("Network error while updating prescription.");
    }
  }

  const selectedPatient = patients.find((p) => p.id === selectedPatientId) ?? null;

  const computedBmi = (() => {
    const w = Number(weightKg);
    const h = Number(heightCm);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
      return "";
    }
    const hm = h / 100;
    return (w / (hm * hm)).toFixed(1);
  })();

  function handleAppointmentChange(appointmentId: string) {
    setSelectedAppointmentId(appointmentId);
    const match = appointments.find((a) => a.id === appointmentId);
    if (match) {
      setSelectedPatientId(match.patient.id);
    }
  }

  function addItemRow() {
    setItems((prev) => [
      ...prev,
      {
        medicationName: "",
        dosage: "",
        frequency: "Once daily",
        scheduleTimes: "08:00",
        instructions: "",
        reminderEnabled: true,
      },
    ]);
  }

  function removeItemRow(index: number) {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFeedback(null);
    setSubmitting(true);

    try {
      const today = new Date().toISOString().slice(0, 10);
      const payload = {
        patientId: selectedPatientId,
        ...(selectedAppointmentId ? { appointmentId: selectedAppointmentId } : {}),
        bpSystolic: bpSystolic ? Number(bpSystolic) : undefined,
        bpDiastolic: bpDiastolic ? Number(bpDiastolic) : undefined,
        tempC: tempC ? Number(tempC) : undefined,
        heartRate: heartRate ? Number(heartRate) : undefined,
        weightKg: weightKg ? Number(weightKg) : undefined,
        heightCm: heightCm ? Number(heightCm) : undefined,
        chiefComplaint,
        diagnosis,
        clinicalNotes,
        ...(includePrescription
          ? {
              prescription: {
                notes: rxNotes || undefined,
                items: items.map((item) => ({
                  medicationName: item.medicationName,
                  dosage: item.dosage,
                  frequency: item.frequency,
                  scheduleTimes: item.scheduleTimes
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                  startDate: `${today}T00:00:00.000Z`,
                  instructions: item.instructions || undefined,
                  reminderEnabled: item.reminderEnabled,
                })),
              },
            }
          : {}),
      };

      const response = await fetch("/api/v1/consultations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        consultation?: {
          id: string;
          prescriptions: Array<{ referenceCode: string }>;
        };
        error?: { message?: string };
      };

      if (!response.ok || !data.consultation) {
        setError(data.error?.message ?? "Unable to save consultation.");
        return;
      }

      const issuedCode = data.consultation.prescriptions[0]?.referenceCode;
      setFeedback(
        issuedCode
          ? `Consultation saved and prescription ${issuedCode} issued.`
          : "Consultation saved."
      );
      setChiefComplaint("");
      setDiagnosis("");
      setClinicalNotes("");
      setRxNotes("");
      setSelectedAppointmentId("");
      await Promise.all([loadInProgress(), loadPatientContext(selectedPatientId)]);
      window.dispatchEvent(new Event("bhc:appointments-updated"));
    } catch {
      setError("Network error while saving consultation.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="consultations"
      className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-6 shadow-xs space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/50 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed/60 text-primary">
            <Stethoscope className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-on-surface">
              Clinical Vitals &amp; E-Prescription Builder
            </h2>
            <p className="text-xs text-on-surface-variant">
              Record structured vitals, clinical findings, and medication reminder schedules.
            </p>
          </div>
        </div>
        {selectedPatient ? (
          <span className="rounded-full bg-surface-container-low px-3 py-1 font-label text-xs font-semibold text-on-surface-variant tabular-nums">
            {selectedPatient.fullName} &bull; {selectedPatient.patientCode}
          </span>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label
            className="block font-label text-xs font-semibold text-on-surface-variant"
            htmlFor="consult-appt"
          >
            In-progress appointment (optional)
          </label>
          <select
            id="consult-appt"
            value={selectedAppointmentId}
            onChange={(e) => handleAppointmentChange(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
          >
            <option value="">Walk-in consultation (no appointment)</option>
            {appointments.map((appt) => (
              <option key={appt.id} value={appt.id}>
                {appt.patient.fullName} ({appt.patient.patientCode}) &mdash; {appt.reason}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            className="block font-label text-xs font-semibold text-on-surface-variant"
            htmlFor="consult-patient"
          >
            Patient
          </label>
          <select
            id="consult-patient"
            required
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 text-sm text-on-surface focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
          >
            {patients.map((patient) => (
              <option key={patient.id} value={patient.id}>
                {patient.fullName} ({patient.patientCode})
              </option>
            ))}
          </select>
        </div>
      </div>

      {selectedPatient ? (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-start gap-3 rounded-2xl border border-error/25 bg-error-container/70 p-4 text-on-error-container">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-error text-on-error">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="text-xs">
                <p className="font-label font-bold uppercase">Allergies</p>
                <p className="mt-0.5 font-medium">
                  {selectedPatient.allergies.length > 0
                    ? selectedPatient.allergies.join(", ")
                    : "None recorded"}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-2xl border border-secondary-fixed-dim bg-secondary-fixed/70 p-4 text-on-secondary-fixed">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-on-primary">
                <HeartPulse className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="text-xs">
                <p className="font-label font-bold uppercase">Chronic conditions</p>
                <p className="mt-0.5 font-medium">
                  {selectedPatient.chronicConditions.length > 0
                    ? selectedPatient.chronicConditions.join(", ")
                    : "None recorded"}
                </p>
              </div>
            </div>
          </div>

          {patientAdherence ? (
            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-xl bg-surface-container-low/60 p-3.5">
                <p className="font-label font-semibold uppercase text-on-surface-variant">
                  7-day adherence
                </p>
                <p className="mt-1 font-display text-base font-bold text-on-surface tabular-nums">
                  {patientAdherence.adherence7d.totalCount > 0
                    ? `${patientAdherence.adherence7d.adherenceRate}% (${patientAdherence.adherence7d.takenCount}/${patientAdherence.adherence7d.totalCount} taken)`
                    : "No doses due yet"}
                </p>
              </div>
              <div className="rounded-xl bg-surface-container-low/60 p-3.5">
                <p className="font-label font-semibold uppercase text-on-surface-variant">
                  30-day adherence
                </p>
                <p className="mt-1 font-display text-base font-bold text-on-surface tabular-nums">
                  {patientAdherence.adherence30d.totalCount > 0
                    ? `${patientAdherence.adherence30d.adherenceRate}% (${patientAdherence.adherence30d.takenCount}/${patientAdherence.adherence30d.totalCount} taken)`
                    : "No doses due yet"}
                </p>
              </div>
            </div>
          ) : null}

          {patientPrescriptions.length > 0 ? (
            <div className="space-y-2.5 rounded-xl bg-surface-container-low/60 p-4">
              <p className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                Patient Prescriptions ({patientPrescriptions.length})
              </p>
              <div className="divide-y divide-outline-variant/50 text-xs">
                {patientPrescriptions.slice(0, 5).map((rx) => (
                  <div
                    key={rx.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div>
                      <span className="font-mono font-bold text-on-surface tabular-nums">
                        {rx.referenceCode}
                      </span>
                      <span
                        className={`ml-2 rounded-full px-2 py-0.5 font-label text-xs font-semibold ${
                          rx.status === "ACTIVE"
                            ? "bg-tertiary-fixed text-on-tertiary-fixed"
                            : rx.status === "REVOKED"
                              ? "bg-error-container text-on-error-container"
                              : "bg-surface-container-high text-on-surface-variant"
                        }`}
                      >
                        {rx.status}
                      </span>
                      <p className="mt-0.5 text-on-surface-variant">
                        {rx.items.map((i) => `${i.medicationName} ${i.dosage}`).join(", ")}
                      </p>
                    </div>
                    {rx.status === "ACTIVE" ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void handleUpdatePrescriptionStatus(rx.id, "COMPLETED")
                          }
                          className="min-h-11 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3.5 py-2 font-label text-xs font-semibold text-on-surface hover:bg-surface-container-low"
                        >
                          Complete
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleUpdatePrescriptionStatus(rx.id, "REVOKED")
                          }
                          className="min-h-11 rounded-xl border border-error-container bg-error-container/70 px-3.5 py-2 font-label text-xs font-semibold text-on-error-container hover:bg-error-container"
                        >
                          Revoke
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          <div className="space-y-1">
            <label
              htmlFor="vital-bp-sys"
              className="block font-label text-xs font-semibold text-on-surface-variant"
            >
              Systolic BP (mmHg)
            </label>
            <input
              id="vital-bp-sys"
              type="number"
              placeholder="120"
              value={bpSystolic}
              onChange={(e) => setBpSystolic(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3 py-2 text-sm text-on-surface tabular-nums focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="vital-bp-dia"
              className="block font-label text-xs font-semibold text-on-surface-variant"
            >
              Diastolic BP (mmHg)
            </label>
            <input
              id="vital-bp-dia"
              type="number"
              placeholder="80"
              value={bpDiastolic}
              onChange={(e) => setBpDiastolic(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3 py-2 text-sm text-on-surface tabular-nums focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="vital-temp"
              className="block font-label text-xs font-semibold text-on-surface-variant"
            >
              Temperature (°C)
            </label>
            <input
              id="vital-temp"
              type="number"
              step="0.1"
              placeholder="36.6"
              value={tempC}
              onChange={(e) => setTempC(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3 py-2 text-sm text-on-surface tabular-nums focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="vital-hr"
              className="block font-label text-xs font-semibold text-on-surface-variant"
            >
              Heart Rate (bpm)
            </label>
            <input
              id="vital-hr"
              type="number"
              placeholder="72"
              value={heartRate}
              onChange={(e) => setHeartRate(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3 py-2 text-sm text-on-surface tabular-nums focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="vital-weight"
              className="block font-label text-xs font-semibold text-on-surface-variant"
            >
              Weight (kg)
            </label>
            <input
              id="vital-weight"
              type="number"
              step="0.1"
              placeholder="65.0"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3 py-2 text-sm text-on-surface tabular-nums focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="vital-height"
              className="block font-label text-xs font-semibold text-on-surface-variant"
            >
              Height (cm)
            </label>
            <input
              id="vital-height"
              type="number"
              step="0.1"
              placeholder="165"
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3 py-2 text-sm text-on-surface tabular-nums focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="vital-bmi"
              className="block font-label text-xs font-semibold text-on-surface-variant"
            >
              BMI (auto)
            </label>
            <input
              id="vital-bmi"
              type="text"
              readOnly
              placeholder="—"
              value={computedBmi ? `${computedBmi}` : ""}
              className="min-h-11 w-full rounded-xl border border-outline-variant/50 bg-surface-container-low px-3 py-2 text-sm font-semibold text-on-surface-variant tabular-nums"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            required
            value={chiefComplaint}
            onChange={(e) => setChiefComplaint(e.target.value)}
            placeholder="Chief complaint"
            className="rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 text-sm text-on-surface placeholder:text-outline focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
          />
          <input
            type="text"
            required
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            placeholder="Diagnosis"
            className="rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 text-sm text-on-surface placeholder:text-outline focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
          />
        </div>

        <textarea
          required
          rows={2}
          value={clinicalNotes}
          onChange={(e) => setClinicalNotes(e.target.value)}
          placeholder="Clinical notes"
          className="w-full rounded-xl border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 text-sm text-on-surface placeholder:text-outline focus:border-primary-container focus:bg-surface-container-lowest focus:outline-none"
        />

        <div className="space-y-4 rounded-2xl border border-outline-variant/60 bg-surface-container-low/50 p-5">
          <label className="flex cursor-pointer items-center gap-2.5 font-label text-sm font-semibold text-on-surface">
            <input
              type="checkbox"
              checked={includePrescription}
              onChange={(e) => setIncludePrescription(e.target.checked)}
              className="h-4 w-4 accent-primary-container"
            />
            <span>Issue e-prescription with this consultation</span>
          </label>

          {includePrescription ? (
            <div className="space-y-3">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="grid gap-2.5 rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-3.5 sm:grid-cols-5"
                >
                  <input
                    type="text"
                    required
                    placeholder="Medication"
                    value={item.medicationName}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, medicationName: e.target.value } : row
                        )
                      )
                    }
                    className="rounded-lg border border-outline-variant/80 px-2.5 py-2 text-xs text-on-surface"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Dosage (e.g. 5mg)"
                    value={item.dosage}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, dosage: e.target.value } : row
                        )
                      )
                    }
                    className="rounded-lg border border-outline-variant/80 px-2.5 py-2 text-xs text-on-surface"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Frequency"
                    value={item.frequency}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, frequency: e.target.value } : row
                        )
                      )
                    }
                    className="rounded-lg border border-outline-variant/80 px-2.5 py-2 text-xs text-on-surface"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Times (08:00,20:00)"
                    value={item.scheduleTimes}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, scheduleTimes: e.target.value } : row
                        )
                      )
                    }
                    className="rounded-lg border border-outline-variant/80 px-2.5 py-2 text-xs text-on-surface tabular-nums"
                  />
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      placeholder="Instructions"
                      value={item.instructions}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, instructions: e.target.value } : row
                          )
                        )
                      }
                      className="min-w-0 flex-1 rounded-lg border border-outline-variant/80 px-2.5 py-2 text-xs text-on-surface"
                    />
                    {items.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => removeItemRow(idx)}
                        aria-label="Remove medication item"
                        className="rounded-lg border border-error-container p-2 text-error hover:bg-error-container/50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={addItemRow}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-primary/40 bg-primary-fixed/30 px-3.5 py-2 font-label text-xs font-semibold text-primary transition-colors hover:bg-primary-fixed/60"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add medication</span>
                </button>
                <input
                  type="text"
                  placeholder="Prescription notes (optional)"
                  value={rxNotes}
                  onChange={(e) => setRxNotes(e.target.value)}
                  className="min-w-[220px] flex-1 rounded-xl border border-outline-variant/80 bg-surface-container-lowest px-3 py-2 text-xs text-on-surface"
                />
              </div>
            </div>
          ) : null}
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-error/30 bg-error-container/70 px-4 py-2.5 text-xs font-semibold text-on-error-container"
          >
            {error}
          </p>
        ) : null}
        {feedback ? (
          <p
            role="status"
            aria-live="polite"
            className="rounded-xl border border-tertiary/25 bg-tertiary-fixed/70 px-4 py-2.5 text-xs font-semibold text-on-tertiary-fixed"
          >
            {feedback}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting || !selectedPatientId}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary-container px-6 py-3 font-label text-sm font-semibold text-on-primary shadow-xs transition-colors hover:bg-primary disabled:opacity-60"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>{submitting ? "Saving consultation..." : "Save consultation"}</span>
        </button>
      </form>
    </section>
  );
}
