import { argon2, randomBytes, timingSafeEqual } from "node:crypto";

const ARGON2_VERSION = 19;
const DEFAULT_MEMORY_KIB = 65536;
const DEFAULT_PASSES = 3;
const DEFAULT_PARALLELISM = 1;
const DEFAULT_TAG_LENGTH = 32;
const SALT_BYTES = 16;

interface ParsedArgon2Hash {
  memory: number;
  passes: number;
  parallelism: number;
  salt: Buffer;
  digest: Buffer;
}

function deriveArgon2id(
  plainPassword: string,
  salt: Buffer,
  memory: number,
  passes: number,
  parallelism: number,
  tagLength: number
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    argon2(
      "argon2id",
      {
        message: plainPassword,
        nonce: salt,
        memory,
        passes,
        parallelism,
        tagLength,
      },
      (error, derivedKey) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(derivedKey);
      }
    );
  });
}

function encodeUnpaddedBase64(buf: Buffer): string {
  return buf.toString("base64").replace(/=+$/g, "");
}

function decodeBase64(value: string): Buffer | null {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    return null;
  }
  const buf = Buffer.from(value, "base64");
  return buf.length > 0 ? buf : null;
}

function parseArgon2Phc(storedHash: string): ParsedArgon2Hash | null {
  const parts = storedHash.split("$");
  if (parts.length !== 6 || parts[0] !== "" || parts[1] !== "argon2id") {
    return null;
  }

  const versionPart = parts[2];
  const paramPart = parts[3];
  const saltPart = parts[4];
  const digestPart = parts[5];

  if (!versionPart || !paramPart || !saltPart || !digestPart) {
    return null;
  }

  if (versionPart !== `v=${ARGON2_VERSION}`) {
    return null;
  }

  const paramMatch = /^m=(\d+),t=(\d+),p=(\d+)$/.exec(paramPart);
  if (!paramMatch) {
    return null;
  }

  const memory = Number(paramMatch[1]);
  const passes = Number(paramMatch[2]);
  const parallelism = Number(paramMatch[3]);

  if (
    !Number.isInteger(memory) ||
    !Number.isInteger(passes) ||
    !Number.isInteger(parallelism) ||
    memory < 8 ||
    passes < 1 ||
    parallelism < 1
  ) {
    return null;
  }

  const salt = decodeBase64(saltPart);
  const digest = decodeBase64(digestPart);
  if (!salt || !digest) {
    return null;
  }

  return { memory, passes, parallelism, salt, digest };
}

export async function hashPassword(plainPassword: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const derived = await deriveArgon2id(
    plainPassword,
    salt,
    DEFAULT_MEMORY_KIB,
    DEFAULT_PASSES,
    DEFAULT_PARALLELISM,
    DEFAULT_TAG_LENGTH
  );

  return `$argon2id$v=${ARGON2_VERSION}$m=${DEFAULT_MEMORY_KIB},t=${DEFAULT_PASSES},p=${DEFAULT_PARALLELISM}$${encodeUnpaddedBase64(salt)}$${encodeUnpaddedBase64(derived)}`;
}

export async function verifyPassword(
  plainPassword: string,
  storedHash: string
): Promise<boolean> {
  const parsed = parseArgon2Phc(storedHash);
  if (!parsed) {
    return false;
  }

  const derived = await deriveArgon2id(
    plainPassword,
    parsed.salt,
    parsed.memory,
    parsed.passes,
    parsed.parallelism,
    parsed.digest.length
  );

  if (derived.length !== parsed.digest.length) {
    return false;
  }

  return timingSafeEqual(derived, parsed.digest);
}
