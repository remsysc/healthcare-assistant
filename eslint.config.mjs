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
