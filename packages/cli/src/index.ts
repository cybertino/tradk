#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { generateMigration } from './commands/module/migration/generate.js';
import { diffMigrations } from './commands/module/migration/diff.js';
import { unreleasedMigrations } from './commands/module/migration/unreleased.js';
import { bumpVersion, showVersion } from './commands/module/version.js';
import { applyMigrations } from './commands/migration/apply.js';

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

const cwd = (options: Options) => (options.cwd as string | undefined) ?? process.cwd();
const dir = (options: Options) => (options.dir as string | undefined) ?? 'src/migrations';

const COMMON_OPTIONS =
  '  --dir       Migrations directory, relative to the module (default: src/migrations)\n' +
  '  --cwd       Module directory (default: the current directory)';

const PROFILE_OPTIONS =
  '  --profile   tradk.cli.yaml profile (default: its `profile`)\n' +
  '  --set       Override a setting, e.g. --set db.database=scratch (not secrets)\n' +
  '  --cwd       Project directory (default: the current directory)';

/** Commands by their words, e.g. `module migration generate`. */
const commands: Record<string, Command> = {
  'migration apply': {
    description: "Applies the pending migrations of the app's modules.",
    usage:
      'tradk migration apply [--profile <name>] [--set <section.key=value>]... [--cwd <path>]\n\n' +
      "  Applies the migrations of the project's modules (dependencies with\n" +
      '  "tradk": { "module": true }) to the database of a tradk.cli.yaml profile.\n\n' +
      PROFILE_OPTIONS,
    run: (options) =>
      applyMigrations({
        cwd: cwd(options),
        profile: options.profile as string | undefined,
        set: options.set as string[] | undefined,
      }),
  },
  'module migration generate': {
    description: 'Generates a new (unreleased) migration for the module.',
    usage:
      'tradk module migration generate [--name <name>] [--dir <dir>] [--cwd <path>]\n\n' +
      '  --name, -n  Name of the migration, e.g. add_customer_email (default: migration)\n' +
      COMMON_OPTIONS,
    run: (options) =>
      generateMigration({
        cwd: cwd(options),
        dir: dir(options),
        name: options.name as string | undefined,
      }),
  },
  'module migration diff': {
    description: 'Shows table changes that have no migration yet (exit code 1 if any).',
    usage: `tradk module migration diff [--dir <dir>] [--cwd <path>]\n\n${COMMON_OPTIONS}`,
    run: (options) => diffMigrations({ cwd: cwd(options), dir: dir(options) }),
  },
  'module migration unreleased': {
    description: 'Shows migrations not released in a version yet (exit code 1 if any).',
    usage: `tradk module migration unreleased [--dir <dir>] [--cwd <path>]\n\n${COMMON_OPTIONS}`,
    run: (options) => unreleasedMigrations({ cwd: cwd(options), dir: dir(options) }),
  },
  'module version': {
    description: "Shows the module's version and its unreleased migrations.",
    usage: `tradk module version [--dir <dir>] [--cwd <path>]\n\n${COMMON_OPTIONS}`,
    run: (options) => showVersion({ cwd: cwd(options), dir: dir(options) }),
  },
  'module version bump': {
    description: 'Bumps the version and releases the unreleased migrations in it.',
    usage:
      'tradk module version bump <major|minor|patch> [--dir <dir>] [--cwd <path>]\n\n' +
      '  A breaking migration can only be released with `major`.\n\n' +
      COMMON_OPTIONS,
    run: (options, args) => bumpVersion(args[0], { cwd: cwd(options), dir: dir(options) }),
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
      help: { type: 'boolean', short: 'h' },
    },
  });

  const words = positionals.map((word) => aliases[word] ?? word);
  const { command, args } = findCommand(words);

  if (!command) {
    if (words.length > 0) console.error(`Unknown command: tradk ${positionals.join(' ')}\n`);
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
