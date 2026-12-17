# Tradk — план архитектуры

> Название: **Tradk** (trade + sdk). Домен: tradk.ru — свободен на момент обсуждения.

---

## 1. Стек

| Слой                       | Выбор                                                                                      | Почему                                                                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime                    | Node.js + TypeScript, **ESM**                                                              | Отказ от CommonJS-наследия NestJS                                                                                                      |
| HTTP-фреймворк             | **Fastify**                                                                                | Без GraphQL/decorators/тяжёлого DI; plugin encapsulation как основа модульности; зрелость (OpenJS Foundation, LTS)                     |
| ORM                        | **Drizzle**                                                                                | Композируемая TS-схема — каждый модуль экспортирует свой кусок схемы как обычные объекты, без центрального файла (в отличие от Prisma) |
| БД                         | **PostgreSQL**                                                                             | Стандарт рынка РФ на 2026 (вытесняет MySQL)                                                                                            |
| API наружу                 | **REST**                                                                                   | Не GraphQL                                                                                                                             |
| API между модулями         | Прямые вызовы через объединённое дерево `operations` (в рамках процесса), без сетевого RPC | Модули сливаются в единый `PlatformRuntime`                                                                                            |
| Гибкие запросы с relations | Упрощённый JSON:API-подобный слой (`?with=`), поверх Drizzle relational query API          | Ближе к PostgREST/Strapi, чем к GraphQL — без резолверов и SDL                                                                         |

---

## 2. Принцип разделения core / страны / интеграции

**Ядро (`@tradk/core`) — полностью страно-независимое.** Не содержит НДС, 54-ФЗ, маркировку и т.д. Минимальная универсальная доменная модель: Order, Product, Customer, Payment, Inventory — с полем `customFields: jsonb` на расширяемых сущностях.

**Страновые пакеты — отдельный npm-scope на каждую юрисдикцию:**

```
@tradk/core           — ядро (страно-независимое)
@tradk/sdk            — SDK для разработки модулей
@tradk/cli            — CLI

@tradk-ru/core         — обязательные правила РФ (фискализация, налоговые схемы, маркировка)
@tradk-ru/sdek         — интеграция СДЭК
@tradk-ru/yookassa     — интеграция ЮKassa
@tradk-ru/boxberry     — интеграция Boxberry

@tradk-kz/core         — (по аналогии, при необходимости)
```

Обоснование: количество юрисдикций ограничено (5-10 first-party), поэтому отдельный scope на страну — разумная организационная граница, а не оверинжиниринг. Всё, что специфично для страны (и обязательные правила, и опциональные интеграции), живёт в её собственном scope — без раздвоения между «главным» и «страновым» неймспейсом.

**Открытый вопрос:** если два страновых пакета подключены в одном проекте одновременно (мультиюрисдикционный кейс) — как разрешается конфликт, если оба предоставляют `operations.calculateTax`. Пока не решено, отложено до появления второй реальной юрисдикции.

---

## 3. Контракт модуля

Модуль — фабрика-функция, возвращающая объект:

```typescript
export function sdekShipping(options: { apiKey: string }) {
  return {
    // Собственная Drizzle-схема модуля
    schema: { sdekShipments },

    // Атомы — минимальные независимые функции
    atoms: {
      fetchRates: async (ctx, order) => {
        /* ... */
      },
      applyMarkup: async (ctx, rate) => rate,
    },

    // Операции — композиция атомов
    operations: {
      calculateShipping: async (ctx, order) => {
        const rates = await ctx.atoms.fetchRates(ctx, order);
        return ctx.atoms.selectCheapest(ctx, rates);
      },
    },

    // REST-роуты (Fastify plugin encapsulation)
    routes: (fastify, ctx) => {
      fastify.post('/shipping/sdek/calculate', async (req, reply) => {
        const result = await ctx.operations.calculateShipping(
          ctx,
          req.body.order,
        );
        return reply.send(result);
      });
    },

    // Хуки на события ядра
    hooks: {
      onOrderFulfilled: async (ctx, order) => {
        /* ... */
      },
    },

    // Расширение чужих (core) сущностей — custom fields + queryable relations
    extendsEntity: {
      entity: 'Order',
      fields: z.object({ sdekTrackNumber: z.string().optional() }),
      queryable: { relations: { sdekShipment: {/* ... */} } },
    },
  };
}
```

**Ключевые принципы:**

- **Нет реестра модулей как структуры данных.** Состояние = `tradk.config.ts` (массив подключённых объектов) + `package.json` + стандартные Drizzle-миграции. Никакого отдельного ID/версии/прав модуля, которые нужно было бы где-то регистрировать (в отличие от Medusa).
- **Нет permissions/sandboxing.** Модуль = npm-пакет, доверие как в npm-экосистеме. Декларативные «права» без реального enforcement — иллюзия безопасности, решили не делать.
- **Модули сливаются (merge) в единый `PlatformRuntime`.** После загрузки нет понятия «отдельный модуль» — есть одна цельная система `atoms`/`operations`/`schema`/`hooks`.
- **Конфликты имён при слиянии — явная ошибка** (например, `duplicate atom key`), а не тихая перезапись.
- **Расширяешь чужое — через `extendsEntity` в манифесте. Описываешь своё — рядом со своей схемой.** Один принцип на custom fields и на queryable-allowlist.

---

## 4. Override и хуки

```typescript
sdekShipping({ apiKey: '...' })
  .override('atoms.applyMarkup', async (ctx, rate, original) => rate * 1.15)
  .hook('operations.calculateShipping', 'after', async (ctx, order, result) => {
    await ctx.analytics.track('shipping_calculated', { cost: result.cost });
  });
```

- **`.override(path, fn)`** — полная замена атома/операции, с доступом к `original` третьим аргументом (декорирование vs полная замена)
- **`.hook(path, 'before'|'after', fn)`** — side-эффекты без изменения результата, можно навешивать несколько от разных источников без конфликта
- Правило приоритета: если операция переопределена целиком — атомы внутри неё не вызываются автоматически; если не переопределена — каждый вызов `ctx.atoms.X` разрешается в актуальную (возможно, переопределённую) версию атома

---

## 5. Конфигурация проекта

```typescript
// tradk.config.ts — тонкий, композиция через обычные ES-модули
import { defineConfig } from '@tradk/core';
import { shippingModules, paymentModules } from './config/modules';

export default defineConfig({
  database: { url: process.env.DATABASE_URL! },
  modules: [...shippingModules, ...paymentModules],
});
```

- Модули импортируются как **объекты** (фабрики), не строки — типобезопасность, автокомплит, go-to-definition
- Разбиение на файлы — обычный `import`/`export *`, без спецмеханизма
- Типизация накопленного `PlatformContext` — **TypeScript declaration merging** (`declare module '@tradk/sdk'`) для core-сервисов, написанных до того, как известен финальный набор модулей + runtime-guard в загрузчике как страховка от рассинхрона «типизировано» / «реально установлено»
- **Открытый вопрос:** как совместить global declaration merging с типобезопасным chain-подходом (`.use()`) в композиционном корне для точной типизации именно установленных в конкретном проекте модулей

---

## 6. Гибкие запросы (упрощённый аналог GraphQL)

```
POST /orders/query
Body: { "columns": { "id": true, "total": true }, "with": { "customer": true, "items": { "with": { "product": true } } } }
```

- Реализуется через **Drizzle relational query API** (`with`/`columns`) — один эффективный SQL-запрос, без dataloader/N+1 проблем GraphQL
- Обязательна **санитизация против allowlist** (`defineQueryable`) — нельзя скармливать пользовательский JSON в Drizzle напрямую
- Allowlist для **своих** таблиц модуля — рядом со схемой; allowlist-**расширения** чужих сущностей — через `extendsEntity.queryable`
- Финальный allowlist каждой core-сущности собирается тем же `mergeModules`-паттерном, что `atoms`/`operations`

---

## 7. Этапы разработки

1. **PoC** — core-схема (Order/Product/Customer) на Drizzle + Fastify bootstrap + один модуль вручную (без CLI)
2. **Module Loader + Event Bus** — рантайм-обнаружение, event bus, Zod-валидация манифеста, merge-логика с явной ошибкой на конфликт имён
3. **SDK** (`@tradk/sdk`) — `definePlatformModule()`, `extendEntity()`, `defineQueryable()`, типизированный `ctx`, тест-харнесс
4. **CLI** (`@tradk/cli`) — `init`, `dev`, `module create/validate/install/publish`
5. **Референсные модули** — `@tradk-ru/core` (fiscal/marking минимально) + 1-2 интеграции (СДЭК или ЮKassa) — тест архитектуры на реальном кейсе
6. **AI-генерация модулей** — только после стабилизации контракта на референсных модулях

---

## 8. Как использовать этот документ

Положить в репозиторий как `docs/architecture.md`. При работе с Claude Code или новых сессиях — указывать: «прочитай docs/architecture.md и следуй этому плану» вместо пересказа истории чата.
