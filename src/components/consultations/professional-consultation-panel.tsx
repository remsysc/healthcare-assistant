"use client";

import { AlertTriangle, HeartPulse, Plus, Stethoscope, Trash2 } from "lucide-react";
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

  useEffect(() => {
    if (!selectedPatientId) {
      setPatientAdherence(null);
      return;
    }
    let active = true;
    async function loadAdherence() {
      try {
        const res = await fetch(`/api/v1/patients/${selectedPatientId}`);
        if (!res.ok || !active) {
          return;
        }
        const data = (await res.json()) as {
          adherence?: {
            adherence7d: { adherenceRate: number; takenCount: number; totalCount: number };
            adherence30d: { adherenceRate: number; takenCount: number; totalCount: number };
          };
        };
        if (active) {
          setPatientAdherence(data.adherence ?? null);
        }
      } catch {
        if (active) {
          setPatientAdherence(null);
        }
      }
    }
    void loadAdherence();
    return () => {
      active = false;
    };
  }, [selectedPatientId]);

  const selectedPatient = patients.find((p) => p.id === selectedPatientId) ?? null;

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
      await loadInProgress();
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
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
    >
      <div className="flex items-center gap-2">
        <Stethoscope className="h-5 w-5 text-teal-700" aria-hidden="true" />
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Clinical consultation & prescription issuance
          </h2>
          <p className="text-xs text-slate-600">
            Record structured vitals, clinical findings, and medication reminder schedules.
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-slate-700" htmlFor="consult-appt">
            In-progress appointment (optional)
          </label>
          <select
            id="consult-appt"
            value={selectedAppointmentId}
            onChange={(e) => handleAppointmentChange(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
          >
            <option value="">Walk-in consultation (no appointment)</option>
            {appointments.map((appt) => (
              <option key={appt.id} value={appt.id}>
                {appt.patient.fullName} ({appt.patient.patientCode}) — {appt.reason}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700" htmlFor="consult-patient">
            Patient
          </label>
          <select
            id="consult-patient"
            required
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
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
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-red-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            <div className="text-xs">
              <p className="font-bold uppercase">Allergies</p>
              <p>
                {selectedPatient.allergies.length > 0
                  ? selectedPatient.allergies.join(", ")
                  : "None recorded"}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950">
            <HeartPulse className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
            <div className="text-xs">
              <p className="font-bold uppercase">Chronic conditions</p>
              <p>
                {selectedPatient.chronicConditions.length > 0
                  ? selectedPatient.chronicConditions.join(", ")
                  : "None recorded"}
              </p>
            </div>
          </div>
          {patientAdherence ? (
            <div className="sm:col-span-2 grid gap-2 sm:grid-cols-2 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="font-semibold uppercase text-slate-600">
                  7-day adherence
                </p>
                <p className="mt-0.5 font-bold text-slate-900">
                  {patientAdherence.adherence7d.adherenceRate}% (
                  {patientAdherence.adherence7d.takenCount}/
                  {patientAdherence.adherence7d.totalCount} taken)
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="font-semibold uppercase text-slate-600">
                  30-day adherence
                </p>
                <p className="mt-0.5 font-bold text-slate-900">
                  {patientAdherence.adherence30d.adherenceRate}% (
                  {patientAdherence.adherence30d.takenCount}/
                  {patientAdherence.adherence30d.totalCount} taken)
                </p>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <input
            type="number"
            placeholder="BP Sys (mmHg)"
            value={bpSystolic}
            onChange={(e) => setBpSystolic(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
          />
          <input
            type="number"
            placeholder="BP Dia (mmHg)"
            value={bpDiastolic}
            onChange={(e) => setBpDiastolic(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Temp (C)"
            value={tempC}
            onChange={(e) => setTempC(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
          />
          <input
            type="number"
            placeholder="HR (bpm)"
            value={heartRate}
            onChange={(e) => setHeartRate(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Weight (kg)"
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Height (cm)"
            value={heightCm}
            onChange={(e) => setHeightCm(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
          />
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <input
            type="text"
            required
            value={chiefComplaint}
            onChange={(e) => setChiefComplaint(e.target.value)}
            placeholder="Chief complaint"
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
          />
          <input
            type="text"
            required
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            placeholder="Diagnosis"
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
          />
        </div>

        <textarea
          required
          rows={2}
          value={clinicalNotes}
          onChange={(e) => setClinicalNotes(e.target.value)}
          placeholder="Clinical notes"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
        />

        <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-900">
            <input
              type="checkbox"
              checked={includePrescription}
              onChange={(e) => setIncludePrescription(e.target.checked)}
            />
            <span>Issue prescription with this consultation</span>
          </label>

          {includePrescription ? (
            <div className="space-y-2.5">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="grid gap-2 rounded-lg border border-slate-200 bg-white p-2.5 sm:grid-cols-5"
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
                    className="rounded border border-slate-300 px-2 py-1 text-xs"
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
                    className="rounded border border-slate-300 px-2 py-1 text-xs"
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
                    className="rounded border border-slate-300 px-2 py-1 text-xs"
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
                    className="rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                  <div className="flex items-center gap-1">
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
                      className="min-w-0 flex-1 rounded border border-slate-300 px-2 py-1 text-xs"
                    />
                    {items.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => removeItemRow(idx)}
                        aria-label="Remove medication item"
                        className="rounded border border-red-200 p-1 text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={addItemRow}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add medication</span>
                </button>
                <input
                  type="text"
                  placeholder="Prescription notes (optional)"
                  value={rxNotes}
                  onChange={(e) => setRxNotes(e.target.value)}
                  className="min-w-[220px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                />
              </div>
            </div>
          ) : null}
        </div>

        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
            {error}
          </p>
        ) : null}
        {feedback ? (
          <p className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-900">
            {feedback}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting || !selectedPatientId}
          className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
        >
          {submitting ? "Saving consultation..." : "Save consultation"}
        </button>
      </form>
    </section>
  );
}
