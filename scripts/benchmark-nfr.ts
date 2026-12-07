import { formatClinicDate } from "../src/core/medications/schedule-calc";
import { db } from "../src/lib/db";
import { listAppointments } from "../src/modules/appointments/service";
import { hashPassword } from "../src/modules/auth/password";
import { getPatientDetail, searchPatients } from "../src/modules/patients/service";
import { exportPrescriptionPdf } from "../src/modules/prescriptions/service";
import {
  dispatchDueReminders,
  getMedicationSchedule,
} from "../src/modules/reminders/service";

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) {
    return 0;
  }
  const index = Math.min(
    sorted.length - 1,
    Math.ceil((p / 100) * sorted.length) - 1
  );
  return Number((sorted[index] ?? 0).toFixed(2));
}

function summarize(samples: number[]) {
  const sorted = [...samples].sort((a, b) => a - b);
  return {
    count: sorted.length,
    p50Ms: percentile(sorted, 50),
    p95Ms: percentile(sorted, 95),
    maxMs: Number((sorted[sorted.length - 1] ?? 0).toFixed(2)),
  };
}

async function main() {
  const dbUrl =
    process.env.TEST_DATABASE_URL ??
    process.env.DATABASE_URL ??
    "postgresql://postgres:postgres@127.0.0.1:5432/healthcare_assistant_test?schema=public";
  process.env.DATABASE_URL = dbUrl;

  await db.$connect();
  await db.$executeRawUnsafe(
    'TRUNCATE TABLE "AuditLog", "PushSubscription", "Notification", "MedicationDoseLog", "PrescriptionItem", "Prescription", "Consultation", "Referral", "Appointment", "AvailabilitySlot", "Session", "PatientProfile", "User" RESTART IDENTITY CASCADE'
  );

  const passwordHash = await hashPassword("BenchPass123!");
  const bhw = await db.user.create({
    data: {
      email: "bhw@bench.local",
      passwordHash,
      fullName: "Bench BHW",
      role: "BHW",
    },
  });
  const doctor = await db.user.create({
    data: {
      email: "doc@bench.local",
      passwordHash,
      fullName: "Dr. Bench",
      role: "PROFESSIONAL",
    },
  });

  const now = new Date("2026-12-10T00:02:00.000Z");
  const clinicDate = formatClinicDate(now);
  const startDate = new Date("2026-12-01T00:00:00.000Z");
  const endDate = new Date("2026-12-31T00:00:00.000Z");

  let targetPatientId = "";
  let targetRxId = "";

  for (let i = 1; i <= 50; i += 1) {
    const user = await db.user.create({
      data: {
        email: `patient${i}@bench.local`,
        passwordHash,
        fullName: `Patient ${i}`,
        role: "CITIZEN",
      },
    });
    const patient = await db.patientProfile.create({
      data: {
        userId: user.id,
        patientCode: `BHC-2026-${String(i).padStart(4, "0")}`,
        fullName: `Patient ${i}`,
        birthDate: new Date("1970-01-01T00:00:00.000Z"),
        sex: "MALE",
        createdById: bhw.id,
      },
    });
    const rx = await db.prescription.create({
      data: {
        referenceCode: `RX-2026-${String(i).padStart(6, "0")}`,
        patientId: patient.id,
        professionalId: doctor.id,
        status: "ACTIVE",
        items: {
          create: [
            {
              medicationName: "Amlodipine",
              dosage: "5mg",
              frequency: "Once daily",
              scheduleTimes: ["08:00"],
              startDate,
              endDate,
              reminderEnabled: true,
            },
            {
              medicationName: "Losartan",
              dosage: "50mg",
              frequency: "Once daily",
              scheduleTimes: ["08:00"],
              startDate,
              endDate,
              reminderEnabled: true,
            },
          ],
        },
      },
    });

    if (i === 1) {
      targetPatientId = patient.id;
      targetRxId = rx.id;
    }
  }

  const staffActor = {
    userId: bhw.id,
    role: "BHW" as const,
    status: "ACTIVE" as const,
  };

  await searchPatients(staffActor, "Patient 1", { ipAddress: null });
  await getPatientDetail(staffActor, targetPatientId, { ipAddress: null });

  const querySamples: number[] = [];
  for (let i = 0; i < 30; i += 1) {
    const t0 = performance.now();
    await Promise.all([
      searchPatients(staffActor, "Patient", { ipAddress: null }),
      getPatientDetail(staffActor, targetPatientId, { ipAddress: null }),
      getMedicationSchedule(
        staffActor,
        { date: clinicDate, patientId: targetPatientId },
        { ipAddress: null }
      ),
      listAppointments(staffActor, {}),
    ]);
    querySamples.push(performance.now() - t0);
  }

  const pdfSamples: number[] = [];
  for (let i = 0; i < 10; i += 1) {
    const t0 = performance.now();
    await exportPrescriptionPdf(staffActor, targetRxId, { ipAddress: null });
    pdfSamples.push(performance.now() - t0);
  }

  const tickStart = performance.now();
  const tickResult = await dispatchDueReminders({
    now,
    channels: ["IN_APP"],
  });
  const tickDurationMs = Number((performance.now() - tickStart).toFixed(2));

  const querySummary = summarize(querySamples);
  const pdfSummary = summarize(pdfSamples);

  const report = {
    queries: querySummary,
    pdfExport: pdfSummary,
    reminderTick: {
      durationMs: tickDurationMs,
      createdDoseLogs: tickResult.createdDoseLogs,
      sentNotifications: tickResult.sentNotifications,
    },
    budgets: {
      queryP95MaxMs: 300,
      pdfP95MaxMs: 1500,
      tickMaxMs: 5000,
    },
  };

  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);

  const passed =
    querySummary.p95Ms < 300 &&
    pdfSummary.p95Ms < 1500 &&
    tickDurationMs < 5000;

  await db.$disconnect();
  if (!passed) {
    process.exit(1);
  }
}

main().catch(async (error) => {
  process.stderr.write(`${String(error)}\n`);
  await db.$disconnect();
  process.exit(1);
});
