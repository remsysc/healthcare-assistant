import nodemailer from "nodemailer";
import { BRAND } from "@/core/brand";
import { CLINIC_TIME_ZONE, formatClinicTime } from "@/core/time/clinic-clock";
import { getEnv } from "@/lib/env";

export async function sendMedicationReminderEmail(input: {
  to: string;
  patientName: string;
  medicationName: string;
  dosage: string;
  scheduledFor: Date;
}): Promise<void> {
  const env = getEnv();
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: false,
  });

  const timeString = formatClinicTime(input.scheduledFor);

  await transporter.sendMail({
    from: env.SMTP_FROM,
    to: input.to,
    subject: `Medication Reminder: ${input.medicationName} (${input.dosage})`,
    text: [
      `Hello ${input.patientName},`,
      "",
      `This is your ${BRAND.name} reminder to take ${input.medicationName} (${input.dosage}) scheduled at ${timeString} (${CLINIC_TIME_ZONE}).`,
      "",
      `Open the ${BRAND.name} portal to mark this dose as TAKEN, SKIPPED, or SNOOZED.`,
    ].join("\n"),
  });
}
