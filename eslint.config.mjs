import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  {
    ignores: [".next/**", "out/**", "build/**", "next-env.d.ts"],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    files: ["src/core/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@prisma/client",
              message:
                "Keep src/core/ pure. Move Prisma usage to src/modules/ or src/lib/.",
            },
            {
              name: "react",
              message:
                "Keep src/core/ pure. Move React code to src/components/ or src/app/.",
            },
            {
              name: "fs",
              message:
                "Keep src/core/ pure. Move filesystem I/O to src/lib/ or scripts/.",
            },
            {
              name: "node:fs",
              message:
                "Keep src/core/ pure. Move filesystem I/O to src/lib/ or scripts/.",
            },
            {
              name: "nodemailer",
              message:
                "Keep src/core/ pure. Move mailer usage to src/lib/mailer.ts.",
            },
            {
              name: "web-push",
              message:
                "Keep src/core/ pure. Move web-push usage to src/lib/web-push.ts.",
            },
          ],
          patterns: [
            {
              group: ["next", "next/*"],
              message:
                "Keep src/core/ pure. Move Next.js imports to src/app/ or src/modules/.",
            },
            {
              group: ["@/lib/*", "@/modules/*"],
              message:
                "Dependencies flow strictly inward: src/core/ must not import from @/lib/* or @/modules/*.",
            },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "MemberExpression[object.name='process'][property.name='env']",
          message:
            "Keep src/core/ pure. Read environment config in src/lib/env.ts and pass values in.",
        },
      ],
    },
  },
  {
    files: ["src/app/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@/lib/db",
              message:
                "Do not query Prisma/db directly from src/app or src/components. Call a use-case function from @/modules/* instead.",
            },
            {
              name: "@prisma/client",
              message:
                "Do not import @prisma/client in src/app or src/components. Use domain types from @/core/* or service outputs from @/modules/*.",
            },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "Literal[value=/\\btext-\\[(?:[1-9]|1[01])px\\]/]",
          message:
            "Do not use sub-12px text classes. Use text-xs (12px) or larger.",
        },
        {
          selector:
            "TemplateElement[value.raw=/\\btext-\\[(?:[1-9]|1[01])px\\]/]",
          message:
            "Do not use sub-12px text classes. Use text-xs (12px) or larger.",
        },
        {
          selector: "Literal[value=/\\bmin-h-[1-8]\\b/]",
          message:
            "Do not use sub-36px control heights (min-h-8 or smaller). Use min-h-9 for dense rows or min-h-11 for primary touch targets.",
        },
        {
          selector:
            "Literal[value=/\\b(?:bg|text|border)-(?:slate|gray|zinc|red|emerald|amber|blue|teal|indigo|sky|rose|green|yellow)-[0-9]{2,3}\\b/]",
          message:
            "Do not use raw Tailwind palette colors in UI components. Use semantic tokens from src/app/globals.css.",
        },
        {
          selector:
            "TemplateElement[value.raw=/\\b(?:bg|text|border)-(?:slate|gray|zinc|red|emerald|amber|blue|teal|indigo|sky|rose|green|yellow)-[0-9]{2,3}\\b/]",
          message:
            "Do not use raw Tailwind palette colors in UI components. Use semantic tokens from src/app/globals.css.",
        },
        {
          selector: "Literal[value=/^#[0-9a-fA-F]{3,8}$/]",
          message:
            "Do not hardcode hex colors in UI components. Use semantic tokens from src/app/globals.css.",
        },
        {
          selector:
            "Literal[value=/^https?:\\/\\/(?:upload\\.wikimedia\\.org|images\\.pexels\\.com)\\//]",
          message:
            "Do not hotlink remote Wikimedia or Pexels images. Bundle local WebP/SVG assets under public/images/.",
        },
      ],
    },
  },
  {
    files: ["src/modules/**/*.ts"],
    ignores: ["src/modules/patients/**/*.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "CallExpression[callee.object.property.name='patientProfile'][callee.property.name=/^(findUnique|findFirst)$/] Property[key.name='where'] Property[key.name='userId']",
          message:
            "Do not hand-roll citizen patientProfile lookups by userId. Use resolvePatientReadScope or resolveRequiredCitizenPatientId from '@/modules/patients/scope'.",
        },
      ],
    },
  },
  {
    files: ["tests/integration/**/*.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "AssignmentExpression[left.object.object.name='process'][left.object.property.name='env'][left.property.name='DATABASE_URL']",
          message:
            "Do not override process.env.DATABASE_URL inside integration test files. Configure the single test DB default in vitest.integration.config.ts.",
        },
        {
          selector: "Literal[value=/^postgresql:\\/\\//]",
          message:
            "Do not hardcode PostgreSQL connection strings in integration test files. Use the single default in vitest.integration.config.ts.",
        },
      ],
    },
  },
];

export default eslintConfig;
