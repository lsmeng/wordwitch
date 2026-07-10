#!/usr/bin/env node

import { existsSync, lstatSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST_PATH = resolve(ROOT, 'docs/milestones/manifest.json');
const REQUIRED_HEADINGS = [
  '## Scope Completed',
  '## Acceptance Evidence',
  '## Commands Run',
  '## Files Changed',
  '## Deviations',
  '## Risks',
  '## Reviewer Notes',
];

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function loadManifest() {
  if (!existsSync(MANIFEST_PATH)) throw new Error('Missing docs/milestones/manifest.json');
  const worktree = readFileSync(MANIFEST_PATH, 'utf8');
  try {
    const committed = execFileSync('git', ['show', 'HEAD:docs/milestones/manifest.json'], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    if (worktree !== committed) {
      throw new Error('Milestone manifest differs from Git HEAD. Only Codex may change and commit gate policy; controller self-authorization is blocked.');
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Milestone manifest differs')) throw error;
    throw new Error('Cannot verify milestone manifest against Git HEAD.');
  }
  return JSON.parse(worktree);
}

function reviewPath(milestone) {
  return resolve(ROOT, `docs/milestones/reviews/${milestone.id}.json`);
}

function loadReview(milestone) {
  const path = reviewPath(milestone);
  return existsSync(path) ? readJson(path) : null;
}

function projectRelative(inputPath) {
  const absolute = isAbsolute(inputPath) ? inputPath : resolve(ROOT, inputPath);
  return relative(ROOT, absolute).split('\\').join('/');
}

function pathAllowed(filePath, prefixes) {
  const rel = projectRelative(filePath);
  if (rel === '..' || rel.startsWith('../')) return false;
  return prefixes.some((prefix) => {
    const normalized = prefix.replace(/^\.\//, '');
    return normalized.endsWith('/') ? rel.startsWith(normalized) : rel === normalized;
  });
}

function hasSymlinkComponent(filePath) {
  const rel = projectRelative(filePath);
  if (rel === '..' || rel.startsWith('../')) return true;
  let current = ROOT;
  for (const part of rel.split('/')) {
    current = resolve(current, part);
    if (existsSync(current) && lstatSync(current).isSymbolicLink()) return true;
  }
  return false;
}

function bashAllowed(command, milestone) {
  const value = command.trim();
  if (!value) return true;
  if (/[><|;`\r\n]/.test(value) || value.includes('$(') || value.includes('&&') || value.includes('||')) return false;
  if (/\b(rm|mv|cp|ln|touch|mkdir|chmod|chown|tee|dd|truncate|install)\b/.test(value)) return false;
  if (/\b(sed\s+-i|perl\s+-i|find\b.*\s-(delete|exec)|git\s+(add|commit|checkout|clean|reset|restore|stash|push|pull|merge|rebase|switch))\b/.test(value)) return false;
  if (/\b(gh|curl|wget)\b/.test(value)) return false;

  const safeReaders = [
    /^(rg|cat|ls|wc|head|tail)\b/,
    /^sed\s+-n\b/,
    /^find\b/,
    /^git\s+(status|diff|log|show|rev-parse)\b/,
    /^npm\s+test\b/,
    /^npm\s+run\s+(milestone:(status|check|self-test|await-review)|lint|build)\b/,
    /^node\s+scripts\/milestone-gate\.mjs\s+(status|check|self-test|await-review)\b/,
  ];
  const implementationCommands = [
    /^godot(4)?\b/,
    /^xcodebuild\b/,
    /^(\.\/)?gradlew\b/,
    /^gradle\b/,
    /^adb\b/,
    /^sips\s+-g\b/,
  ];
  const allowed = milestone.allowImplementationCommands ? [...safeReaders, ...implementationCommands] : safeReaders;
  return allowed.some((pattern) => pattern.test(value));
}

function parseFrontmatter(text) {
  if (!text.startsWith('---\n')) return {};
  const end = text.indexOf('\n---\n', 4);
  if (end === -1) return {};
  const result = {};
  for (const line of text.slice(4, end).split('\n')) {
    const match = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (match) result[match[1]] = match[2].trim();
  }
  return result;
}

function milestoneById(manifest, id) {
  const milestone = manifest.milestones.find((item) => item.id === id);
  if (!milestone) throw new Error(`Unknown milestone: ${id}`);
  return milestone;
}

function activeMilestone(manifest) {
  return manifest.milestones.find((milestone) => loadReview(milestone)?.verdict !== 'PASS') ?? null;
}

function inspectMilestone(manifest, milestone) {
  const errors = [];
  const warnings = [];
  const prior = manifest.milestones.slice(0, manifest.milestones.indexOf(milestone));
  for (const dependency of prior) {
    if (loadReview(dependency)?.verdict !== 'PASS') {
      errors.push(`Prerequisite ${dependency.id} has no Codex PASS review.`);
    }
  }

  const reportPath = resolve(ROOT, milestone.report);
  let frontmatter = {};
  if (!existsSync(reportPath)) {
    errors.push(`Missing report: ${milestone.report}`);
  } else {
    const report = readFileSync(reportPath, 'utf8');
    if (report.length < (milestone.reportMinimumBytes ?? 1500)) {
      errors.push(`Report is too short (${report.length} bytes); minimum is ${milestone.reportMinimumBytes ?? 1500}.`);
    }
    frontmatter = parseFrontmatter(report);
    if (frontmatter.milestone !== milestone.id) errors.push(`Report milestone must be ${milestone.id}.`);
    if (frontmatter.status !== 'READY_FOR_REVIEW') errors.push('Report status must be READY_FOR_REVIEW.');
    if (frontmatter.owner !== milestone.owner) errors.push(`Report owner must be ${milestone.owner}.`);
    const revision = Number(frontmatter.revision);
    if (!Number.isInteger(revision) || revision < 1) errors.push('Report revision must be a positive integer.');
    if (revision > (milestone.maxRevisions ?? 3)) errors.push(`Report revision exceeds maximum ${milestone.maxRevisions ?? 3}.`);
    for (const heading of REQUIRED_HEADINGS) {
      if (!report.includes(heading)) errors.push(`Report is missing heading: ${heading}`);
    }
    if (/\b(TODO|TBD|PLACEHOLDER)\b/i.test(report)) {
      warnings.push('Report contains TODO/TBD/PLACEHOLDER; explain each occurrence before review.');
    }
  }

  for (const artifact of milestone.requiredArtifacts) {
    if (!existsSync(resolve(ROOT, artifact))) errors.push(`Missing artifact: ${artifact}`);
  }

  for (const [artifact, rule] of Object.entries(milestone.artifactRules ?? {})) {
    const artifactPath = resolve(ROOT, artifact);
    if (!existsSync(artifactPath)) continue;
    const size = statSync(artifactPath).size;
    if (rule.minimumBytes && size < rule.minimumBytes) {
      errors.push(`${artifact} is too short (${size} bytes); minimum is ${rule.minimumBytes}.`);
    }
    if (rule.requiredText?.length) {
      const content = readFileSync(artifactPath, 'utf8');
      for (const required of rule.requiredText) {
        if (!content.includes(required)) errors.push(`${artifact} is missing required text: ${required}`);
      }
    }
  }

  const review = loadReview(milestone);
  if (review?.verdict === 'FAIL') {
    const reportRevision = Number(frontmatter.revision ?? 0);
    const requiredRevision = Number(review.requiredRevision ?? review.reportRevision + 1);
    if (reportRevision < requiredRevision) {
      errors.push(`Codex requested report revision ${requiredRevision}; current revision is ${reportRevision}.`);
    }
  }

  return {
    milestone,
    reportPath,
    frontmatter,
    review,
    errors,
    warnings,
    ready: errors.length === 0,
  };
}

function pendingReview(inspection) {
  if (!inspection.ready) return false;
  if (!inspection.review) return true;
  if (inspection.review.escalated) return false;
  if (inspection.review.verdict === 'FAIL') {
    return Number(inspection.frontmatter.revision) >= Number(inspection.review.requiredRevision ?? Infinity);
  }
  return false;
}

function gitHead() {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function printInspection(inspection) {
  console.log(`${inspection.milestone.id} ${inspection.milestone.title}`);
  console.log(`owner: ${inspection.milestone.owner}`);
  console.log(`report: ${inspection.milestone.report}`);
  console.log(`ready: ${inspection.ready ? 'yes' : 'no'}`);
  if (inspection.review) console.log(`review: ${inspection.review.verdict} by ${inspection.review.reviewer}`);
  for (const warning of inspection.warnings) console.log(`WARN: ${warning}`);
  for (const error of inspection.errors) console.log(`FAIL: ${error}`);
}

function status(manifest, json = false) {
  const active = activeMilestone(manifest);
  const snapshot = {
    enabled: manifest.enabled,
    active: active?.id ?? null,
    milestones: manifest.milestones.map((milestone) => ({
      id: milestone.id,
      owner: milestone.owner,
      verdict: loadReview(milestone)?.verdict ?? 'UNREVIEWED',
      reportExists: existsSync(resolve(ROOT, milestone.report)),
    })),
  };
  if (json) {
    console.log(JSON.stringify(snapshot, null, 2));
    return;
  }
  console.log(`milestone gate: ${snapshot.enabled ? 'ENABLED' : 'DISABLED'}`);
  console.log(`active milestone: ${snapshot.active ?? 'ALL COMPLETE'}`);
  for (const item of snapshot.milestones) {
    console.log(`${item.id}  ${item.owner.padEnd(7)}  ${item.verdict.padEnd(10)}  report:${item.reportExists ? 'yes' : 'no'}`);
  }
}

function readHookInput() {
  try {
    const input = readFileSync(0, 'utf8').trim();
    return input ? JSON.parse(input) : {};
  } catch {
    return {};
  }
}

function block(reason) {
  console.error(reason);
  process.exit(2);
}

function hookStop(manifest) {
  readHookInput();
  if (!manifest.enabled) return;
  const milestone = activeMilestone(manifest);
  if (!milestone) return;
  const inspection = inspectMilestone(manifest, milestone);
  if (!inspection.ready) {
    block([
      `${milestone.id} cannot stop yet.`,
      ...inspection.errors.map((error) => `- ${error}`),
      `Finish only ${milestone.id}, run npm run milestone:check -- ${milestone.id}, and submit its report.`,
    ].join('\n'));
  }
  if (pendingReview(inspection)) {
    console.log(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'Stop',
        additionalContext: `${milestone.id} is READY_FOR_REVIEW. Stop work and wait for Codex. Do not begin the next milestone.`,
      },
    }));
  }
}

function hookPreTool(manifest) {
  const input = readHookInput();
  if (!manifest.enabled) return;
  const toolName = input.tool_name ?? '';
  const toolInput = input.tool_input ?? {};
  const command = String(toolInput.command ?? '');
  if (toolName === 'Bash' && /milestone(?::review|-gate\.mjs\s+review)/.test(command)) {
    block('Milestone review commands are reserved for Codex. Submit a READY_FOR_REVIEW report instead.');
  }

  const milestone = activeMilestone(manifest);
  if (!milestone) return;
  if (toolName === 'Bash' && !bashAllowed(command, milestone)) {
    block(`${milestone.id} Bash command is outside the milestone safe allowlist: ${command}`);
  }
  const inspection = inspectMilestone(manifest, milestone);
  if (pendingReview(inspection) && (toolName === 'Edit' || toolName === 'Write')) {
    block(`${milestone.id} is awaiting Codex review. File writes are frozen until PASS or FAIL feedback arrives.`);
  }

  if (toolName === 'Edit' || toolName === 'Write') {
    const filePath = toolInput.file_path ?? toolInput.path;
    if (!filePath) block(`Cannot verify ${toolName} path for active milestone ${milestone.id}.`);
    if (hasSymlinkComponent(filePath)) block(`Symlink or workspace escape blocked: ${projectRelative(filePath)}`);
    if (!pathAllowed(filePath, milestone.allowedWritePrefixes)) {
      block(`${milestone.id} may only write: ${milestone.allowedWritePrefixes.join(', ')}. Blocked: ${projectRelative(filePath)}`);
    }
  }
}

function hookSession(manifest) {
  readHookInput();
  if (!manifest.enabled) return;
  const milestone = activeMilestone(manifest);
  if (!milestone) {
    console.log('All Wordwitch milestones have Codex PASS reviews.');
    return;
  }
  const inspection = inspectMilestone(manifest, milestone);
  console.log([
    `WORDWITCH MILESTONE GATE: active=${milestone.id}, owner=${milestone.owner}.`,
    `Allowed writes: ${milestone.allowedWritePrefixes.join(', ')}.`,
    inspection.ready
      ? 'The report is ready. Wait for Codex review; do not start the next milestone.'
      : `Complete only ${milestone.id}; required report: ${milestone.report}.`,
  ].join(' '));
}

function writeReview(manifest, args) {
  const [id, verdictRaw, ...rest] = args;
  const verdict = String(verdictRaw ?? '').toUpperCase();
  if (!id || !['PASS', 'FAIL'].includes(verdict)) {
    throw new Error('Usage: milestone:review -- <id> PASS|FAIL [notes]');
  }
  const milestone = milestoneById(manifest, id);
  const inspection = inspectMilestone(manifest, milestone);
  if (verdict === 'PASS' && !inspection.ready) {
    printInspection(inspection);
    throw new Error('Cannot PASS a milestone whose structural check fails.');
  }
  const reportRevision = Number(inspection.frontmatter.revision ?? 0);
  const maxRevisions = milestone.maxRevisions ?? 3;
  const escalated = verdict === 'FAIL' && reportRevision >= maxRevisions;
  const review = {
    milestone: id,
    verdict,
    reviewer: 'codex',
    reviewedAt: new Date().toISOString(),
    reviewedCommit: gitHead(),
    reportRevision,
    requiredRevision: verdict === 'FAIL' ? reportRevision + 1 : reportRevision,
    escalated,
    notes: rest.join(' ').trim() || (verdict === 'PASS' ? 'Accepted.' : 'See reviewer findings.'),
  };
  const path = reviewPath(milestone);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(review, null, 2)}\n`);
  console.log(`${id} review written: ${verdict}`);
  if (verdict === 'PASS') {
    const next = activeMilestone(manifest);
    console.log(`next active milestone: ${next?.id ?? 'ALL COMPLETE'}`);
  } else if (escalated) {
    console.log(`revision limit reached at ${reportRevision}; automated rework is stopped and user review is required`);
  } else {
    console.log(`required report revision: ${review.requiredRevision}`);
  }
}

function selfTest(manifest) {
  const ids = new Set();
  const reports = new Set();
  for (const milestone of manifest.milestones) {
    if (ids.has(milestone.id)) throw new Error(`Duplicate milestone id: ${milestone.id}`);
    if (reports.has(milestone.report)) throw new Error(`Duplicate milestone report: ${milestone.report}`);
    if (!Array.isArray(milestone.allowedWritePrefixes) || milestone.allowedWritePrefixes.length === 0) {
      throw new Error(`${milestone.id} has no allowedWritePrefixes.`);
    }
    if (!Array.isArray(milestone.requiredArtifacts)) throw new Error(`${milestone.id} has no requiredArtifacts array.`);
    ids.add(milestone.id);
    reports.add(milestone.report);
  }
  if (!pathAllowed('docs/wordwitch2/PRODUCT_BRIEF.md', ['docs/wordwitch2/'])) {
    throw new Error('Path prefix self-test failed.');
  }
  if (pathAllowed('src/engine/run.ts', ['docs/wordwitch2/'])) {
    throw new Error('Path escape self-test failed.');
  }
  const specificationMilestone = milestoneById(manifest, 'M0');
  const implementationMilestone = milestoneById(manifest, 'M1');
  if (!bashAllowed('git status --short', specificationMilestone)) throw new Error('Safe Bash read self-test failed.');
  if (bashAllowed('echo bad > src/engine/run.ts', specificationMilestone)) throw new Error('Bash redirection self-test failed.');
  if (bashAllowed('git commit -am bad', specificationMilestone)) throw new Error('Git mutation self-test failed.');
  if (!bashAllowed('npm run milestone:await-review -- M0 30', specificationMilestone)) throw new Error('Review wait Bash self-test failed.');
  if (bashAllowed('npm run milestone:review -- M0 PASS', specificationMilestone)) throw new Error('Review authority Bash self-test failed.');
  if (bashAllowed('godot --headless --path wordwitch-godot', specificationMilestone)) throw new Error('Milestone Bash scope self-test failed.');
  if (!bashAllowed('godot --headless --path wordwitch-godot', implementationMilestone)) throw new Error('Godot Bash self-test failed.');
  console.log(`milestone gate self-test passed (${manifest.milestones.length} milestones)`);
}

function awaitReview(manifest, args) {
  const id = args[0] ?? activeMilestone(manifest)?.id;
  const milestone = milestoneById(manifest, id);
  const intervalArg = args.find((arg, index) => index > 0 && /^\d+$/.test(arg));
  const intervalSeconds = Math.max(5, Number(intervalArg ?? 30));
  const inspection = inspectMilestone(manifest, milestone);
  if (!inspection.ready) {
    printInspection(inspection);
    throw new Error(`${id} is not ready for review.`);
  }
  const submittedRevision = Number(inspection.frontmatter.revision);
  if (manifest.reviewMode === 'bypass') {
    const review = {
      milestone: id,
      verdict: 'PASS',
      reviewer: 'user-bypass',
      reviewedAt: new Date().toISOString(),
      reviewedCommit: gitHead(),
      reportRevision: submittedRevision,
      requiredRevision: submittedRevision,
      bypassed: true,
      notes: 'Review intentionally bypassed by explicit user instruction; this is not a Codex quality approval.',
    };
    const path = reviewPath(milestone);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `${JSON.stringify(review, null, 2)}\n`);
    console.log(JSON.stringify({
      milestone: id,
      verdict: review.verdict,
      reviewer: review.reviewer,
      bypassed: true,
      notes: review.notes,
      requiredRevision: review.requiredRevision,
      nextActive: activeMilestone(manifest)?.id ?? null,
    }, null, 2));
    return;
  }
  console.log(`Waiting for Codex review of ${id} revision ${submittedRevision}; polling every ${intervalSeconds}s.`);
  while (true) {
    const review = loadReview(milestone);
    if (review && Number(review.reportRevision) === submittedRevision) {
      console.log(JSON.stringify({
        milestone: id,
        verdict: review.verdict,
        notes: review.notes,
        requiredRevision: review.requiredRevision,
        escalated: Boolean(review.escalated),
        nextActive: activeMilestone(manifest)?.id ?? null,
      }, null, 2));
      return;
    }
    execFileSync('sleep', [String(intervalSeconds)]);
  }
}

function watch(manifest, args) {
  const intervalArg = args.find((arg) => /^\d+$/.test(arg));
  const intervalSeconds = Math.max(5, Number(intervalArg ?? 30));
  let fingerprint = '';
  const tick = () => {
    const active = activeMilestone(manifest);
    const reportMtime = active && existsSync(resolve(ROOT, active.report))
      ? statSync(resolve(ROOT, active.report)).mtimeMs
      : 0;
    const next = `${active?.id ?? 'complete'}:${reportMtime}:${active ? loadReview(active)?.verdict ?? '' : ''}`;
    if (next !== fingerprint) {
      fingerprint = next;
      console.log(`\n[${new Date().toISOString()}]`);
      status(manifest, false);
      if (active) printInspection(inspectMilestone(manifest, active));
    }
  };
  tick();
  setInterval(tick, intervalSeconds * 1000);
}

const manifest = loadManifest();
const [command = 'status', ...args] = process.argv.slice(2);

try {
  switch (command) {
    case 'status':
      status(manifest, args.includes('--json'));
      break;
    case 'check': {
      const milestone = milestoneById(manifest, args[0] ?? activeMilestone(manifest)?.id);
      const inspection = inspectMilestone(manifest, milestone);
      printInspection(inspection);
      if (!inspection.ready) process.exitCode = 1;
      break;
    }
    case 'review':
      writeReview(manifest, args);
      break;
    case 'hook-stop':
      hookStop(manifest);
      break;
    case 'hook-pretool':
      hookPreTool(manifest);
      break;
    case 'hook-session':
      hookSession(manifest);
      break;
    case 'watch':
      watch(manifest, args);
      break;
    case 'await-review':
      awaitReview(manifest, args);
      break;
    case 'self-test':
      selfTest(manifest);
      break;
    default:
      throw new Error(`Unknown command: ${command}`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
