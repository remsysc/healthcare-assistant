import nodemailer from "nodemailer";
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

  const timeString = input.scheduledFor.toLocaleTimeString("en-PH", {
    timeZone: "Asia/Manila",
    hour: "2-digit",
    minute: "2-digit",
  });

  await transporter.sendMail({
    from: env.SMTP_FROM,
    to: input.to,
    subject: `Medication Reminder: ${input.medicationName} (${input.dosage})`,
    text: [
      `Hello ${input.patientName},`,
      "",
      `This is your Barangay San Isidro Health Center reminder to take ${input.medicationName} (${input.dosage}) scheduled at ${timeString} (Asia/Manila).`,
      "",
      "Open the Barangay San Isidro Health Center portal to mark this dose as TAKEN, SKIPPED, or SNOOZED.",
    ].join("\n"),
  });
}
