import { PrismaClient, ResourceCategory, UserRole, UserStatus } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const admin = await prisma.user.upsert({
    where: { email: "admin@barangay-health.local" },
    update: {},
    create: {
      email: "admin@barangay-health.local",
      passwordHash: "SEED_PLACEHOLDER_HASH_REPLACE_BEFORE_LOGIN",
      fullName: "System Administrator",
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
    },
  });

  const guides = [
    {
      slug: "adult-cpr-basic-life-support",
      category: ResourceCategory.CPR,
      title: "Adult Hands-Only CPR",
      summary: "Immediate chest compression protocol for unresponsive adults.",
      stepsJson: [
        { step: 1, title: "Check Scene & Responsiveness", detail: "Ensure the area is safe. Tap shoulders and shout to check responsiveness and breathing." },
        { step: 2, title: "Call Emergency Services", detail: "Dial local emergency hotline or instruct a bystander to get an AED." },
        { step: 3, title: "Begin Chest Compressions", detail: "Place heel of hand on center of chest, push hard and fast at 100 to 120 compressions per minute." },
        { step: 4, title: "Continue Until Help Arrives", detail: "Minimize interruptions and switch compressors every 2 minutes if fatigued." }
      ],
    },
    {
      slug: "first-aid-bleeding-control",
      category: ResourceCategory.FIRST_AID,
      title: "Severe Bleeding Control",
      summary: "Direct pressure and wound dressing steps for active bleeding.",
      stepsJson: [
        { step: 1, title: "Put On Protective Gloves", detail: "Use clean disposable gloves before touching open wounds." },
        { step: 2, title: "Apply Firm Direct Pressure", detail: "Press clean gauze or cloth firmly over the wound continuously." },
        { step: 3, title: "Add Layers Without Removing", detail: "If blood soaks through, place fresh dressing on top and maintain pressure." },
        { step: 4, title: "Seek Medical Care", detail: "Refer immediately if bleeding does not stop after 10 minutes of firm pressure." }
      ],
    },
    {
      slug: "emergency-heat-stroke-response",
      category: ResourceCategory.EMERGENCY_RESPONSE,
      title: "Heat Stroke Emergency Response",
      summary: "Rapid cooling and triage actions for heat-related emergencies.",
      stepsJson: [
        { step: 1, title: "Move to Shaded Cool Area", detail: "Relocate the person away from direct sun and loosen tight clothing." },
        { step: 2, title: "Cool Rapidly", detail: "Apply wet cloths or ice packs to neck, armpits, and groin while fanning." },
        { step: 3, title: "Monitor Consciousness", detail: "Do not force fluids if the person is confused, vomiting, or unconscious." },
        { step: 4, title: "Transfer to Health Facility", detail: "Arrange urgent transport to the nearest hospital or clinic." }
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
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  });
