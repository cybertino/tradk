#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { previewEmails } from './commands/email/dev.js';
import { previewPdfs } from './commands/pdf/dev.js';
import { generateMigration } from './commands/migration/generate.js';
import { diffMigrations } from './commands/migration/diff.js';
import { unreleasedMigrations } from './commands/migration/unreleased.js';
import { bumpVersion, showVersion } from './commands/version.js';
import { applyMigrations } from './commands/migration/apply.js';
import { removePlugin } from './commands/plugin/remove.js';
import { renamePlugin } from './commands/plugin/rename.js';
import type { AppOptions } from './lib/appDatabase.js';

type Options = Record<string, string | string[] | boolean | undefined>;

interface Command {
  description: string;
  usage: string;
  /**
   * `args`: positional arguments after the command words (e.g. `minor`).
   * Returns the exit code (0 when nothing is returned).
   */
  run(options: Options, args: string[]): Promise<number | void>;
}

const cwd = (options: Options) =>
  (options.cwd as string | undefined) ?? process.cwd();
const dir = (options: Options) =>
  (options.dir as string | undefined) ?? 'src/migrations';

const app = (options: Options): AppOptions => ({
  cwd: cwd(options),
  profile: options.profile as string | undefined,
  set: options.set as string[] | undefined,
});

const COMMON_OPTIONS =
  '  --dir       Migrations directory, relative to the package (default: src/migrations)\n' +
  '  --cwd       Directory of the core or plugin (default: the current directory)';

const PROFILE_OPTIONS =
  '  --profile   tradk.yaml profile (default: its `profile`)\n' +
  '  --set       Override a setting, e.g. --set db.database=scratch (not secrets)\n' +
  '  --cwd       Project directory (default: the current directory)';

/** Commands by their words, e.g. `migration generate`. */
const commands: Record<string, Command> = {
  'migration apply': {
    description:
      "Applies the pending migrations of the app's core and plugins.",
    usage:
      'tradk migration apply [--profile <name>] [--set <section.key=value>]... [--cwd <path>]\n\n' +
      '  Applies them to the database of a tradk.yaml profile. `app` in tradk.yaml is\n' +
      '  the built file that exports `const tradk = createTradk(...)`, which has the\n' +
      '  core, the plugins and their keys, e.g. `app: dist/tradk.js`.\n\n' +
      PROFILE_OPTIONS,
    run: (options) => applyMigrations(app(options)),
  },
  'plugin rename': {
    description:
      "Renames a plugin's schema and columns after its key was changed in the app.",
    usage:
      'tradk plugin rename <old key> <new key> [--profile <name>] [--set <section.key=value>]... [--cwd <path>]\n\n' +
      '  First change the key in createTradk() and build the app. The previous build\n' +
      "  can't use the plugin's tables and columns once they're renamed.\n\n" +
      PROFILE_OPTIONS,
    run: (options, args) => renamePlugin(args[0], args[1], app(options)),
  },
  'plugin remove': {
    description:
      "Drops a removed plugin's tables and columns, with their data.",
    usage:
      'tradk plugin remove <key> [--yes] [--profile <name>] [--set <section.key=value>]... [--cwd <path>]\n\n' +
      '  First remove the plugin from createTradk(), build and deploy the app; uninstall\n' +
      '  its package after this command, which needs it. Shows what it drops, and asks.\n\n' +
      "  --yes, -y   Don't ask\n" +
      PROFILE_OPTIONS,
    run: (options, args) =>
      removePlugin(args[0], { ...app(options), yes: options.yes === true }),
  },
  'email dev': {
    description: "Shows the app's emails, with data that can be changed.",
    usage:
      'tradk email dev [--port <port>] [--cwd <path>]\n\n' +
      '  Shows them again when their files change. `emails` in tradk.yaml is the source\n' +
      '  file that exports `const mailer = createMailer(...)`. Tests are sent with its\n' +
      "  transport, and real data comes from the app's own database (`app`), not from a\n" +
      '  profile. Needs @tradk/email-preview in the project.\n\n' +
      '  --port      Port of the page (default: 3200)\n' +
      '  --cwd       Project directory (default: the current directory)',
    run: (options) =>
      previewEmails({
        cwd: cwd(options),
        port: options.port as string | undefined,
      }),
  },
  'pdf dev': {
    description: "Shows the app's PDFs, with data that can be changed.",
    usage:
      'tradk pdf dev [--port <port>] [--cwd <path>]\n\n' +
      '  Shows them again when their files change. `documents` in tradk.yaml is the\n' +
      '  source file that exports `const documents = createDocuments(...)`. Real data\n' +
      "  comes from the app's own database (`app`), not from a profile. Needs\n" +
      '  @tradk/pdf-preview in the project.\n\n' +
      '  --port      Port of the page (default: 3300)\n' +
      '  --cwd       Project directory (default: the current directory)',
    run: (options) =>
      previewPdfs({
        cwd: cwd(options),
        port: options.port as string | undefined,
      }),
  },
  'migration generate': {
    description:
      'Generates a new (unreleased) migration for the core or plugin.',
    usage:
      'tradk migration generate [--name <name>] [--dir <dir>] [--cwd <path>]\n\n' +
      '  --name, -n  Name of the migration, e.g. add_customer_email (default: migration)\n' +
      COMMON_OPTIONS,
    run: (options) =>
      generateMigration({
        cwd: cwd(options),
        dir: dir(options),
        name: options.name as string | undefined,
      }),
  },
  'migration diff': {
    description:
      'Shows table changes that have no migration yet (exit code 1 if any).',
    usage: `tradk migration diff [--dir <dir>] [--cwd <path>]\n\n${COMMON_OPTIONS}`,
    run: (options) => diffMigrations({ cwd: cwd(options), dir: dir(options) }),
  },
  'migration unreleased': {
    description:
      'Shows migrations not released in a version yet (exit code 1 if any).',
    usage: `tradk migration unreleased [--dir <dir>] [--cwd <path>]\n\n${COMMON_OPTIONS}`,
    run: (options) =>
      unreleasedMigrations({ cwd: cwd(options), dir: dir(options) }),
  },
  version: {
    description: "Shows the package's version and its unreleased migrations.",
    usage: `tradk version [--dir <dir>] [--cwd <path>]\n\n${COMMON_OPTIONS}`,
    run: (options) => showVersion({ cwd: cwd(options), dir: dir(options) }),
  },
  'version bump': {
    description:
      'Bumps the version and releases the unreleased migrations in it.',
    usage:
      'tradk version bump <major|minor|patch> [--dir <dir>] [--cwd <path>]\n\n' +
      '  A breaking migration can only be released with `major`.\n\n' +
      COMMON_OPTIONS,
    run: (options, args) =>
      bumpVersion(args[0], { cwd: cwd(options), dir: dir(options) }),
  },
};

/** `migrations` works as well as `migration`. */
const aliases: Record<string, string> = { migrations: 'migration' };

function printHelp(): void {
  console.log('Usage: tradk <command> [options]\n\nCommands:');
  for (const [name, command] of Object.entries(commands)) {
    console.log(`  ${name.padEnd(28)} ${command.description}`);
  }
  console.log("\nRun `tradk <command> --help` for a command's options.");
}

/** The longest list of leading words that names a command; the rest are its args. */
function findCommand(words: string[]): { command?: Command; args: string[] } {
  for (let length = words.length; length > 0; length--) {
    const command = commands[words.slice(0, length).join(' ')];
    if (command) return { command, args: words.slice(length) };
  }
  return { args: words };
}

async function main(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      name: { type: 'string', short: 'n' },
      dir: { type: 'string' },
      cwd: { type: 'string' },
      profile: { type: 'string', short: 'p' },
      set: { type: 'string', multiple: true },
      port: { type: 'string' },
      yes: { type: 'boolean', short: 'y' },
      help: { type: 'boolean', short: 'h' },
    },
  });

  const words = positionals.map((word) => aliases[word] ?? word);
  const { command, args } = findCommand(words);

  if (!command) {
    if (words.length > 0)
      console.error(`Unknown command: tradk ${positionals.join(' ')}\n`);
    printHelp();
    return words.length > 0 ? 1 : 0;
  }
  if (values.help) {
    console.log(`${command.description}\n\nUsage: ${command.usage}`);
    return 0;
  }

  return (await command.run(values, args)) ?? 0;
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
