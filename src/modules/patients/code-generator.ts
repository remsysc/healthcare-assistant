import { randomBytes } from "node:crypto";
import {
  CLAIM_CODE_ALPHABET,
  CLAIM_CODE_LENGTH,
} from "@/core/patients/claim-policy";

export function generateClaimCode(): string {
  const bytes = randomBytes(CLAIM_CODE_LENGTH);
  let code = "";
  for (let i = 0; i < CLAIM_CODE_LENGTH; i += 1) {
    const byte = bytes[i] ?? 0;
    code += CLAIM_CODE_ALPHABET[byte & 31];
  }
  return code;
}
