import {
  AdvisoryCategory,
  PrismaClient,
  ResourceCategory,
  Sex,
  StockCategory,
  StockStatus,
  UserRole,
  UserStatus,
} from "@prisma/client";
import { hashPassword } from "../src/modules/auth/password";

const prisma = new PrismaClient();

const PLACEHOLDER_HASH = "SEED_PLACEHOLDER_HASH_REPLACE_BEFORE_LOGIN";

async function upsertDemoUser(input: {
  email: string;
  fullName: string;
  role: UserRole;
  passwordHash: string;
}) {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true, passwordHash: true },
  });

  if (!existing) {
    return prisma.user.create({
      data: {
        email: input.email,
        passwordHash: input.passwordHash,
        fullName: input.fullName,
        role: input.role,
        status: UserStatus.ACTIVE,
      },
    });
  }

  if (existing.passwordHash === PLACEHOLDER_HASH) {
    return prisma.user.update({
      where: { id: existing.id },
      data: { passwordHash: input.passwordHash, status: UserStatus.ACTIVE },
    });
  }

  return prisma.user.findUniqueOrThrow({ where: { id: existing.id } });
}

async function main() {
  const defaultPassword = process.env.SEED_DEFAULT_PASSWORD ?? "HealthCare123!";
  const passwordHash = await hashPassword(defaultPassword);

  const admin = await upsertDemoUser({
    email: "admin@barangay-health.local",
    fullName: "System Administrator",
    role: UserRole.ADMIN,
    passwordHash,
  });

  const bhw = await upsertDemoUser({
    email: "bhw@barangay-health.local",
    fullName: "Maria Santos (BHW)",
    role: UserRole.BHW,
    passwordHash,
  });

  const doctor = await upsertDemoUser({
    email: "doctor@barangay-health.local",
    fullName: "Dr. Jose Reyes",
    role: UserRole.PROFESSIONAL,
    passwordHash,
  });

  const citizen = await upsertDemoUser({
    email: "citizen@barangay-health.local",
    fullName: "Juan Dela Cruz",
    role: UserRole.CITIZEN,
    passwordHash,
  });

  const samplePatient = await prisma.patientProfile.upsert({
    where: { patientCode: "BHC-2026-0001" },
    update: {
      userId: citizen.id,
      fullName: citizen.fullName,
    },
    create: {
      userId: citizen.id,
      patientCode: "BHC-2026-0001",
      fullName: citizen.fullName,
      birthDate: new Date("1962-05-14T00:00:00.000Z"),
      sex: Sex.MALE,
      phone: "+639171234567",
      address: "Purok 2, Barangay San Isidro",
      bloodType: "O+",
      allergies: ["Penicillin"],
      chronicConditions: ["Hypertension"],
      emergencyContactName: "Elena Dela Cruz",
      emergencyContactPhone: "+639179876543",
      createdById: bhw.id,
    },
  });

  const existingPrescription = await prisma.prescription.findUnique({
    where: { referenceCode: "RX-2026-000001" },
    select: { id: true },
  });

  if (!existingPrescription) {
    const startDate = new Date();
    startDate.setUTCHours(0, 0, 0, 0);
    const endDate = new Date(startDate.getTime() + 30 * 24 * 60 * 60 * 1000);

    const consultation = await prisma.consultation.create({
      data: {
        patientId: samplePatient.id,
        professionalId: doctor.id,
        bpSystolic: 138,
        bpDiastolic: 88,
        tempC: 36.6,
        heartRate: 76,
        weightKg: 68.5,
        heightCm: 165,
        chiefComplaint: "Routine blood pressure follow-up",
        diagnosis: "Stage 1 Hypertension, controlled",
        clinicalNotes: "Continue daily antihypertensive regimen and low-sodium diet.",
      },
    });

    await prisma.prescription.create({
      data: {
        referenceCode: "RX-2026-000001",
        consultationId: consultation.id,
        patientId: samplePatient.id,
        professionalId: doctor.id,
        status: "ACTIVE",
        expiresAt: endDate,
        notes: "Monitor blood pressure daily at the barangay health station.",
        items: {
          create: [
            {
              medicationName: "Amlodipine",
              dosage: "5mg",
              frequency: "Once daily",
              scheduleTimes: ["08:00"],
              startDate,
              endDate,
              instructions: "Take 1 tablet every morning after breakfast.",
              reminderEnabled: true,
            },
            {
              medicationName: "Losartan",
              dosage: "50mg",
              frequency: "Twice daily",
              scheduleTimes: ["08:00", "20:00"],
              startDate,
              endDate,
              instructions: "Take 1 tablet in the morning and 1 tablet in the evening.",
              reminderEnabled: true,
            },
          ],
        },
      },
    });
  }

  const existingSlotCount = await prisma.availabilitySlot.count({
    where: { professionalId: doctor.id, startTime: { gt: new Date() } },
  });

  if (existingSlotCount === 0) {
    const tomorrow = new Date();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    tomorrow.setUTCHours(1, 0, 0, 0);

    await prisma.availabilitySlot.createMany({
      data: [
        {
          professionalId: doctor.id,
          startTime: tomorrow,
          endTime: new Date(tomorrow.getTime() + 180 * 60 * 1000),
          capacity: 10,
          bookedCount: 0,
          allowWalkIns: true,
          label: "Morning Clinic",
        },
        {
          professionalId: doctor.id,
          startTime: new Date(tomorrow.getTime() + 240 * 60 * 1000),
          endTime: new Date(tomorrow.getTime() + 360 * 60 * 1000),
          capacity: 5,
          bookedCount: 0,
          allowWalkIns: true,
          label: "Afternoon Follow-up",
        },
      ],
    });
  }

  const guides = [
    {
      slug: "adult-cpr-basic-life-support",
      category: ResourceCategory.CPR,
      title: "Adult Hands-Only CPR",
      summary: "Immediate chest compression protocol for unresponsive adults.",
      stepsJson: [
        {
          step: 1,
          title: "Check Scene & Responsiveness",
          detail:
            "Ensure the area is safe. Tap shoulders and shout to check responsiveness and breathing.",
        },
        {
          step: 2,
          title: "Call Emergency Services",
          detail: "Dial local emergency hotline or instruct a bystander to get an AED.",
        },
        {
          step: 3,
          title: "Begin Chest Compressions",
          detail:
            "Place heel of hand on center of chest, push hard and fast at 100 to 120 compressions per minute.",
        },
        {
          step: 4,
          title: "Continue Until Help Arrives",
          detail: "Minimize interruptions and switch compressors every 2 minutes if fatigued.",
        },
      ],
    },
    {
      slug: "first-aid-bleeding-control",
      category: ResourceCategory.FIRST_AID,
      title: "Severe Bleeding Control",
      summary: "Direct pressure and wound dressing steps for active bleeding.",
      stepsJson: [
        {
          step: 1,
          title: "Put On Protective Gloves",
          detail: "Use clean disposable gloves before touching open wounds.",
        },
        {
          step: 2,
          title: "Apply Firm Direct Pressure",
          detail: "Press clean gauze or cloth firmly over the wound continuously.",
        },
        {
          step: 3,
          title: "Add Layers Without Removing",
          detail: "If blood soaks through, place fresh dressing on top and maintain pressure.",
        },
        {
          step: 4,
          title: "Seek Medical Care",
          detail: "Refer immediately if bleeding does not stop after 10 minutes of firm pressure.",
        },
      ],
    },
    {
      slug: "emergency-heat-stroke-response",
      category: ResourceCategory.EMERGENCY_RESPONSE,
      title: "Heat Stroke Emergency Response",
      summary: "Rapid cooling and triage actions for heat-related emergencies.",
      stepsJson: [
        {
          step: 1,
          title: "Move to Shaded Cool Area",
          detail: "Relocate the person away from direct sun and loosen tight clothing.",
        },
        {
          step: 2,
          title: "Cool Rapidly",
          detail: "Apply wet cloths or ice packs to neck, armpits, and groin while fanning.",
        },
        {
          step: 3,
          title: "Monitor Consciousness",
          detail: "Do not force fluids if the person is confused, vomiting, or unconscious.",
        },
        {
          step: 4,
          title: "Transfer to Health Facility",
          detail: "Arrange urgent transport to the nearest hospital or clinic.",
        },
      ],
    },
  ];

  for (const guide of guides) {
    await prisma.educationalResource.upsert({
      where: { slug: guide.slug },
      update: {
        title: guide.title,
        summary: guide.summary,
        stepsJson: guide.stepsJson,
      },
      create: {
        slug: guide.slug,
        category: guide.category,
        title: guide.title,
        summary: guide.summary,
        stepsJson: guide.stepsJson,
        isPublished: true,
        authorId: admin.id,
      },
    });
  }

  const baselineStock = [
    {
      category: StockCategory.MEDICINE,
      name: "Amlodipine 5mg",
      description: "Hypertension • 30-day supply",
      status: StockStatus.AVAILABLE,
      statusNote: null,
      sortOrder: 1,
    },
    {
      category: StockCategory.MEDICINE,
      name: "Losartan 50mg",
      description: "Blood Pressure • 30-day supply",
      status: StockStatus.AVAILABLE,
      statusNote: null,
      sortOrder: 2,
    },
    {
      category: StockCategory.MEDICINE,
      name: "Metformin 500mg",
      description: "Blood Sugar • Refill allocation",
      status: StockStatus.LIMITED,
      statusNote: null,
      sortOrder: 3,
    },
    {
      category: StockCategory.MEDICINE,
      name: "Paracetamol 500mg",
      description: "Fever & Pain Relief • Walk-in",
      status: StockStatus.AVAILABLE,
      statusNote: null,
      sortOrder: 4,
    },
    {
      category: StockCategory.VACCINE,
      name: "Influenza (Flu) Vaccine",
      description: "Senior citizens & priority adults",
      status: StockStatus.AVAILABLE,
      statusNote: null,
      sortOrder: 1,
    },
    {
      category: StockCategory.VACCINE,
      name: "Pneumococcal Vaccine",
      description: "Senior Citizens (60+ yrs)",
      status: StockStatus.AVAILABLE,
      statusNote: null,
      sortOrder: 2,
    },
    {
      category: StockCategory.VACCINE,
      name: "Pediatric Routine Vaccines",
      description: "BCG, Pentavalent, OPV, MMR",
      status: StockStatus.AVAILABLE,
      statusNote: null,
      sortOrder: 3,
    },
    {
      category: StockCategory.VACCINE,
      name: "Tetanus Toxoid Booster",
      description: "Prenatal & wound care",
      status: StockStatus.RESTOCKING,
      statusNote: "Restocking Thu",
      sortOrder: 4,
    },
  ];

  for (const item of baselineStock) {
    const existing = await prisma.clinicStockItem.findFirst({
      where: { category: item.category, name: item.name },
      select: { id: true },
    });
    if (!existing) {
      await prisma.clinicStockItem.create({
        data: {
          ...item,
          isPublished: true,
          updatedById: bhw.id,
        },
      });
    }
  }

  const baselineAdvisories = [
    {
      category: AdvisoryCategory.IMMUNIZATION,
      title: "Free Flu & Senior Vaccines",
      body: "Wednesdays & Fridays, 8:00 AM–12:00 PM at the Barangay San Isidro Health Center.",
      sortOrder: 1,
    },
    {
      category: AdvisoryCategory.MATERNAL_CHILD,
      title: "Prenatal & Pediatric Care",
      body: "Tuesdays & Thursdays, 9:00 AM–3:00 PM. Bring your booklet or claim code.",
      sortOrder: 2,
    },
  ];

  for (const advisory of baselineAdvisories) {
    const existing = await prisma.healthAdvisory.findFirst({
      where: { title: advisory.title },
      select: { id: true },
    });
    if (!existing) {
      await prisma.healthAdvisory.create({
        data: {
          ...advisory,
          isPublished: true,
          authorId: admin.id,
        },
      });
    }
  }
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  });
