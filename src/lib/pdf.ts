import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export interface PrescriptionPdfItem {
  medicationName: string;
  dosage: string;
  frequency: string;
  scheduleTimes: string[];
  startDate: Date;
  endDate: Date | null;
  instructions: string | null;
}

export interface PrescriptionPdfData {
  referenceCode: string;
  status: string;
  issuedAt: Date;
  expiresAt: Date | null;
  notes: string | null;
  patient: {
    patientCode: string;
    fullName: string;
    birthDate: Date;
    sex: string;
    allergies: string[];
  };
  professional: {
    fullName: string;
  };
  items: PrescriptionPdfItem[];
  verificationUrl?: string;
  qrPngBytes?: Uint8Array;
}

function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length === 0 || (words.length === 1 && words[0] === "")) {
    return [];
  }

  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
}

export async function buildPrescriptionPdf(
  data: PrescriptionPdfData
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 44;
  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };

  page.drawRectangle({
    x: margin,
    y: y - 54,
    width: pageWidth - margin * 2,
    height: 54,
    color: rgb(0.06, 0.46, 0.43),
  });

  page.drawText("BARANGAY HEALTH CENTER", {
    x: margin + 14,
    y: y - 22,
    size: 13,
    font: bold,
    color: rgb(1, 1, 1),
  });

  page.drawText("Official Prescription Copy", {
    x: margin + 14,
    y: y - 40,
    size: 10,
    font: regular,
    color: rgb(0.88, 0.98, 0.96),
  });

  page.drawText(data.referenceCode, {
    x: pageWidth - margin - 145,
    y: y - 24,
    size: 12,
    font: bold,
    color: rgb(1, 1, 1),
  });

  page.drawText(`Status: ${data.status}`, {
    x: pageWidth - margin - 145,
    y: y - 40,
    size: 9.5,
    font: regular,
    color: rgb(0.88, 0.98, 0.96),
  });

  y -= 74;

  if (data.qrPngBytes && data.qrPngBytes.length > 0) {
    const qrImage = await pdfDoc.embedPng(data.qrPngBytes);
    const qrSize = 78;
    page.drawImage(qrImage, {
      x: pageWidth - margin - qrSize,
      y: y - qrSize + 8,
      width: qrSize,
      height: qrSize,
    });
  }

  const infoLines = [
    `Patient: ${data.patient.fullName} (${data.patient.patientCode})`,
    `Birth Date: ${formatDateOnly(data.patient.birthDate)}   Sex: ${data.patient.sex}`,
    `Allergies: ${
      data.patient.allergies.length > 0
        ? data.patient.allergies.join(", ")
        : "None recorded"
    }`,
    `Prescribing Professional: ${data.professional.fullName}`,
    `Issued: ${formatDateOnly(data.issuedAt)}${
      data.expiresAt ? `   Expires: ${formatDateOnly(data.expiresAt)}` : ""
    }`,
  ];

  for (const line of infoLines) {
    page.drawText(line, {
      x: margin,
      y,
      size: 10,
      font: regular,
      color: rgb(0.08, 0.12, 0.18),
    });
    y -= 16;
  }

  y -= 10;
  page.drawLine({
    start: { x: margin, y },
    end: { x: pageWidth - margin, y },
    thickness: 1,
    color: rgb(0.82, 0.85, 0.89),
  });
  y -= 20;

  page.drawText("Prescribed Medications", {
    x: margin,
    y,
    size: 12,
    font: bold,
    color: rgb(0.06, 0.46, 0.43),
  });
  y -= 18;

  data.items.forEach((item, index) => {
    const instructionLines = item.instructions
      ? wrapText(`Instructions: ${item.instructions}`, 78)
      : [];
    const blockHeight = 52 + instructionLines.length * 13;
    ensureSpace(blockHeight);

    page.drawText(`${index + 1}. ${item.medicationName} (${item.dosage})`, {
      x: margin,
      y,
      size: 11,
      font: bold,
      color: rgb(0.08, 0.12, 0.18),
    });
    y -= 15;

    const timesText =
      item.scheduleTimes.length > 0
        ? item.scheduleTimes.join(", ")
        : "As directed";
    const rangeText = item.endDate
      ? `${formatDateOnly(item.startDate)} to ${formatDateOnly(item.endDate)}`
      : `From ${formatDateOnly(item.startDate)}`;

    page.drawText(
      `Frequency: ${item.frequency} | Schedule: ${timesText} | ${rangeText}`,
      {
        x: margin + 12,
        y,
        size: 9.5,
        font: regular,
        color: rgb(0.24, 0.29, 0.36),
      }
    );
    y -= 14;

    for (const line of instructionLines) {
      page.drawText(line, {
        x: margin + 12,
        y,
        size: 9.5,
        font: regular,
        color: rgb(0.24, 0.29, 0.36),
      });
      y -= 13;
    }

    y -= 8;
  });

  if (data.notes) {
    ensureSpace(40);
    page.drawText("Clinical Notes", {
      x: margin,
      y,
      size: 10.5,
      font: bold,
      color: rgb(0.08, 0.12, 0.18),
    });
    y -= 14;
    for (const line of wrapText(data.notes, 84)) {
      ensureSpace(15);
      page.drawText(line, {
        x: margin,
        y,
        size: 9.5,
        font: regular,
        color: rgb(0.24, 0.29, 0.36),
      });
      y -= 13;
    }
  }

  if (data.verificationUrl) {
    ensureSpace(24);
    y -= 8;
    page.drawText(`Verification link: ${data.verificationUrl}`, {
      x: margin,
      y,
      size: 8.5,
      font: regular,
      color: rgb(0.35, 0.4, 0.48),
    });
  }

  return pdfDoc.save();
}
