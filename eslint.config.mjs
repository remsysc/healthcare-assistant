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
