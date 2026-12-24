import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

/**
 * `tradk.yaml`: settings for CLI commands that work against an
 * environment (local, test, dev, ...). Profiles hold sections (`db`, ...);
 * each command reads the sections it needs. `app` is the
 * built file that exports the app's `createTradk()` as `tradk`. `emails` is the
 * source file that exports its `createMailer()` as `mailer`, and `documents` the
 * one that exports its `createDocuments()` as `documents`.
 *
 *   app: dist/tradk.js
 *   profile: local
 *
 *   defaults:
 *     db:
 *       driver: postgres
 *       host: localhost
 *       user: ${TRADK_DB_USER}
 *       password: ${TRADK_DB_PASSWORD}
 *
 *   profiles:
 *     local:
 *       db:
 *         database: tradk
 *
 * Secrets (`user`, `password`, `url`, ...) must be `${VAR}` references; the
 * values come from the environment or the project's `.env` (git-ignored).
 */
export const CONFIG_FILE = 'tradk.yaml';

/** Keys that hold secrets: only `${VAR}` references are allowed. */
const SECRET_KEYS = new Set([
  'user',
  'password',
  'url',
  'token',
  'secret',
  'apiKey',
]);

type Section = Record<string, unknown>;

export interface CliConfig {
  /** The built file with the app's `createTradk()`, relative to the project. */
  app?: string;
  profile: string;
  sections: Record<string, Section>;
}

export interface LoadCliConfigOptions {
  /** The project directory (where `tradk.yaml` and `.env` are). */
  cwd: string;
  /** `--profile`; defaults to the file's `profile`. */
  profile?: string;
  /** `--set section.key=value` overrides. */
  set?: string[];
}

interface ConfigFile {
  app?: string;
  emails?: string;
  documents?: string;
  profile?: string;
  defaults?: Record<string, Section>;
  profiles?: Record<string, Record<string, Section>>;
}

/** The app's files, relative to the project. */
export interface AppFiles {
  /** Exports `tradk`. */
  app?: string;
  /** Exports `mailer`. */
  emails?: string;
  /** Exports `documents`. */
  documents?: string;
}

/**
 * The files `tradk.yaml` names, for commands that run the app's own code, with
 * its own settings: the project's `.env` is loaded, and no profile is used.
 */
export function loadAppFiles(cwd: string): AppFiles {
  const { app, emails, documents } = readConfigFile(cwd);

  loadEnvFile(cwd);

  return { app, emails, documents };
}

/** Reads `tradk.yaml`, picks the profile, applies `--set` and fills in `${VAR}`s. */
export function loadCliConfig(options: LoadCliConfigOptions): CliConfig {
  const file = readConfigFile(options.cwd);
  const profile = options.profile ?? file.profile;

  if (!profile) {
    throw new Error(
      `No profile: pass --profile or set \`profile\` in ${CONFIG_FILE}.`,
    );
  }

  const sections = mergeSections(
    file.defaults ?? {},
    profileSections(file, profile),
  );

  checkSecrets(sections, profile);

  applyOverrides(sections, options.set ?? []);

  loadEnvFile(options.cwd);

  return {
    app: file.app,
    profile,
    sections: resolveVariables(sections, profile),
  };
}

/** A section of the resolved profile; fails if the profile doesn't have it. */
export function configSection(config: CliConfig, name: string): Section {
  const section = config.sections[name];

  if (!section) {
    throw new Error(
      `Profile "${config.profile}" in ${CONFIG_FILE} has no \`${name}\` section.`,
    );
  }

  return section;
}

// ---------------------------------------------------------------------------
// File and profiles
// ---------------------------------------------------------------------------

function readConfigFile(cwd: string): ConfigFile {
  const path = join(cwd, CONFIG_FILE);

  if (!existsSync(path)) {
    throw new Error(`${CONFIG_FILE} not found in ${cwd}.`);
  }

  const parsed = parse(readFileSync(path, 'utf8')) as unknown;

  if (parsed !== null && !isObject(parsed)) {
    throw new Error(
      `${CONFIG_FILE} must be a mapping (app, emails, documents, profile, defaults, profiles).`,
    );
  }

  return (parsed ?? {}) as ConfigFile;
}

function profileSections(
  file: ConfigFile,
  profile: string,
): Record<string, Section> {
  const sections = file.profiles?.[profile];

  if (!sections) {
    const known = Object.keys(file.profiles ?? {}).join(', ') || 'none';

    throw new Error(
      `Profile "${profile}" isn't in ${CONFIG_FILE} (profiles: ${known}).`,
    );
  }

  return sections;
}

/** `defaults` with the profile on top, section by section, key by key. */
function mergeSections(
  defaults: Record<string, Section>,
  profile: Record<string, Section>,
): Record<string, Section> {
  const merged: Record<string, Section> = {};

  for (const name of new Set([
    ...Object.keys(defaults),
    ...Object.keys(profile),
  ])) {
    merged[name] = { ...defaults[name], ...profile[name] };
  }

  return merged;
}

// ---------------------------------------------------------------------------
// Secrets
// ---------------------------------------------------------------------------

/** Secrets must come from the environment, never from the file itself. */
function checkSecrets(
  sections: Record<string, Section>,
  profile: string,
): void {
  for (const [name, section] of Object.entries(sections)) {
    for (const [key, value] of Object.entries(section)) {
      if (!SECRET_KEYS.has(key) || isVariableReference(value)) continue;

      throw new Error(
        `${name}.${key} (profile "${profile}") in ${CONFIG_FILE} must be an environment ` +
          `variable, e.g. \${${envName(name, key)}}, set in .env or the environment.`,
      );
    }
  }
}

function isVariableReference(value: unknown): boolean {
  return typeof value === 'string' && /^\$\{\w+\}$/.test(value);
}

function envName(section: string, key: string): string {
  return `TRADK_${section}_${key}`
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .toUpperCase();
}

// ---------------------------------------------------------------------------
// --set overrides
// ---------------------------------------------------------------------------

/** `--set db.database=scratch`: a section key, not a secret (keeps them out of shell history). */
function applyOverrides(
  sections: Record<string, Section>,
  overrides: string[],
): void {
  for (const override of overrides) {
    const match = /^(\w+)\.(\w+)=(.*)$/.exec(override);

    if (!match) {
      throw new Error(
        `--set ${override}: expected section.key=value, e.g. db.database=scratch.`,
      );
    }

    const [, name, key, value] = match as unknown as [
      string,
      string,
      string,
      string,
    ];

    if (SECRET_KEYS.has(key)) {
      throw new Error(
        `--set ${name}.${key}: secrets can't be passed on the command line; use .env.`,
      );
    }

    sections[name] = { ...sections[name], [key]: parseValue(value) };
  }
}

/** `5433` → 5433, `true` → true, anything else stays a string. */
function parseValue(value: string): unknown {
  const parsed = parse(value) as unknown;

  return typeof parsed === 'number' || typeof parsed === 'boolean'
    ? parsed
    : value;
}

// ---------------------------------------------------------------------------
// ${VAR}
// ---------------------------------------------------------------------------

/** The project's `.env`, if any; variables already set in the environment win. */
function loadEnvFile(cwd: string): void {
  const path = join(cwd, '.env');

  if (existsSync(path)) process.loadEnvFile(path);
}

function resolveVariables(
  sections: Record<string, Section>,
  profile: string,
): Record<string, Section> {
  const resolved: Record<string, Section> = {};

  for (const [name, section] of Object.entries(sections)) {
    resolved[name] = {};

    for (const [key, value] of Object.entries(section)) {
      resolved[name][key] = resolveValue(value, `${name}.${key}`, profile);
    }
  }

  return resolved;
}

function resolveValue(value: unknown, path: string, profile: string): unknown {
  if (typeof value !== 'string') return value;

  return value.replace(/\$\{(\w+)\}/g, (_, variable: string) => {
    const env = process.env[variable];

    if (env === undefined) {
      throw new Error(
        `${path} (profile "${profile}") uses \${${variable}}, which isn't set (in .env or the environment).`,
      );
    }

    return env;
  });
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
