import type { FastifyInstance } from "fastify";

/**
 * Minimal module contract (see docs/tradk-architecture-plan.md section 3).
 * No module registry / IDs / versions — a module is just a plain object
 * returned by a factory function and merged into a single PlatformRuntime.
 */
export interface PlatformContext {
  atoms: Record<string, unknown>;
  operations: Record<string, unknown>;
  [key: string]: unknown;
}

export interface PlatformModule {
  schema?: Record<string, unknown>;
  atoms?: Record<string, (ctx: PlatformContext, ...args: any[]) => unknown>;
  operations?: Record<string, (ctx: PlatformContext, ...args: any[]) => unknown>;
  routes?: (fastify: FastifyInstance, ctx: PlatformContext) => void | Promise<void>;
  hooks?: Record<string, (ctx: PlatformContext, ...args: any[]) => unknown>;
}

export interface PlatformRuntime {
  schema: Record<string, unknown>;
  atoms: Record<string, unknown>;
  operations: Record<string, unknown>;
  hooks: Record<string, unknown>;
  modules: PlatformModule[];
}

function mergeSection(
  sectionName: string,
  target: Record<string, unknown>,
  source: Record<string, unknown> | undefined,
) {
  if (!source) return;
  for (const [key, value] of Object.entries(source)) {
    if (key in target) {
      throw new Error(`duplicate ${sectionName} key: "${key}"`);
    }
    target[key] = value;
  }
}

/** Merges modules into one PlatformRuntime. Name conflicts are a hard error. */
export function mergeModules(modules: PlatformModule[]): PlatformRuntime {
  const runtime: PlatformRuntime = {
    schema: {},
    atoms: {},
    operations: {},
    hooks: {},
    modules,
  };

  for (const module of modules) {
    mergeSection("schema", runtime.schema, module.schema);
    mergeSection("atom", runtime.atoms, module.atoms);
    mergeSection("operation", runtime.operations, module.operations);
    // hooks are additive by design — multiple modules may listen to the same hook
    if (module.hooks) {
      for (const [key, fn] of Object.entries(module.hooks)) {
        const list = (runtime.hooks[key] as unknown[] | undefined) ?? [];
        list.push(fn);
        runtime.hooks[key] = list;
      }
    }
  }

  return runtime;
}
