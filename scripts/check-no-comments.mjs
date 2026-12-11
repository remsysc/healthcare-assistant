#!/usr/bin/env node

import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

const TARGET_ROOTS = [
  "src",
  "tests",
  "scripts",
  "prisma",
  ".agents/skills/verify-healthcare-assistant/scripts",
];

const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".mjs"]);

function getScriptKind(filePath) {
  const ext = path.extname(filePath);
  if (ext === ".tsx") return ts.ScriptKind.TSX;
  if (ext === ".ts") return ts.ScriptKind.TS;
  return ts.ScriptKind.JS;
}

function collectFiles(rootDir) {
  const results = [];
  const stack = [path.resolve(process.cwd(), rootDir)];
  while (stack.length > 0) {
    const current = stack.pop();
    const stat = statSync(current, { throwIfNoEntry: false });
    if (!stat) continue;
    if (stat.isDirectory()) {
      for (const entry of readdirSync(current)) {
        stack.push(path.join(current, entry));
      }
    } else if (SOURCE_EXTENSIONS.has(path.extname(current))) {
      results.push(current);
    }
  }
  return results.sort();
}

function findComments(filePath) {
  const raw = readFileSync(filePath, "utf8");
  const text = raw.startsWith("#!") ? raw.replace(/^#![^\n]*/, "") : raw;
  const sourceFile = ts.createSourceFile(
    filePath,
    text,
    ts.ScriptTarget.Latest,
    true,
    getScriptKind(filePath)
  );

  const seen = new Set();
  const hits = [];

  function recordRanges(ranges) {
    if (!ranges) return;
    for (const range of ranges) {
      if (seen.has(range.pos)) continue;
      seen.add(range.pos);
      const { line } = sourceFile.getLineAndCharacterOfPosition(range.pos);
      const snippet = text
        .slice(range.pos, range.end)
        .slice(0, 60)
        .replace(/\s+/g, " ");
      hits.push({ line: line + 1, snippet });
    }
  }

  function visit(node) {
    recordRanges(ts.getLeadingCommentRanges(text, node.pos));
    recordRanges(ts.getTrailingCommentRanges(text, node.end));
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return hits;
}

const allFiles = TARGET_ROOTS.flatMap(collectFiles);
const violations = [];

for (const absPath of allFiles) {
  const relPath = path.relative(process.cwd(), absPath);
  for (const hit of findComments(absPath)) {
    violations.push(`${relPath}:${hit.line}: ${hit.snippet}`);
  }
}

if (violations.length > 0) {
  process.stderr.write(`Found ${violations.length} code comment(s):\n${violations.join("\n")}\n`);
  process.exit(1);
}

process.stdout.write(`Zero code comments across ${allFiles.length} files.\n`);
