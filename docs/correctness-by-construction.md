# Correctness by construction

Prefer designs that eliminate failure modes over designs that detect mistakes afterward. Make invalid states unrepresentable, remove duplicate state and competing owners, and use guarantees provided by the language, database and platform.

Choose the simplest representation that preserves the required behavior. These examples illustrate design choices; they are not additional tasks or a required checklist. Code snippets show the relevant boundary rather than complete applications.

## 1. Represent mutually exclusive outcomes as alternatives

Use a separate representation for each valid outcome instead of independent fields that permit contradictory combinations.

**Bad — independent fields allow conflicting outcomes:**

```ts
type Outcome<T> = {
  success: boolean;
  value?: T;
  error?: Error;
};

const outcome: Outcome<string> = {
  success: true,
  error: new Error("Failed"),
};
```

**Preferred — each alternative carries its own data:**

```ts
type Outcome<T> =
  | { kind: "success"; value: T }
  | { kind: "failure"; error: Error };
```

Prevents representing a successful result as a failure at the same time.

## 2. Keep state and its required data together

Represent each state with the data it requires rather than relying on unrelated optional fields.

**Bad — completion can lack its result:**

```ts
type Job<T> = {
  state: "pending" | "running" | "completed";
  startedAt?: Date;
  result?: T;
};

const job: Job<string> = { state: "completed" };
```

**Preferred — the state determines the required fields:**

```ts
type Job<T> =
  | { state: "pending" }
  | { state: "running"; startedAt: Date }
  | { state: "completed"; result: T };
```

Prevents constructing a completed job through this type without its result.

## 3. Parse external input into meaningful types

Establish input requirements at the boundary and preserve them in the representation used internally.

**Bad — consumers must remember an unstated precondition:**

```ts
function first<T>(items: readonly T[]): T | undefined {
  return items[0];
}

// Every caller must handle or overlook the empty case.
```

**Preferred — parse once into a nonempty collection:**

```ts
type NonEmpty<T> = readonly [T, ...T[]];

function parseNonEmpty<T>(items: readonly T[]): NonEmpty<T> {
  if (items.length === 0) throw new Error("Empty input");
  return [items[0]!, ...items.slice(1)];
}

function first<T>(items: NonEmpty<T>): T {
  return items[0];
}
```

Prevents internal consumers from receiving an empty collection through this interface. An ordinary array remains appropriate when emptiness is valid.

## 4. Make units and identities distinct

Use distinct representations for quantities or identities that must not be interchanged.

**Bad — units are implicit:**

```ts
function scheduleRetry(milliseconds: number) { /* ... */ }
const timeoutInSeconds = 5;
scheduleRetry(timeoutInSeconds);
```

**Preferred — the argument carries its unit:**

```ts
type Seconds = Readonly<{ unit: "seconds"; value: number }>;
type Milliseconds = Readonly<{ unit: "milliseconds"; value: number }>;

function scheduleRetry(delay: Milliseconds) { /* ... */ }

const timeout: Seconds = { unit: "seconds", value: 5 };
scheduleRetry(timeout); // Type error: explicit conversion is required.
```

Prevents accidentally substituting seconds for milliseconds. Apply the same distinction to identifiers such as room IDs and booking IDs when they must not be mixed.

## 5. Derive values instead of maintaining synchronized copies

Keep one authoritative source for a value and calculate dependent values from it.

**Bad — separately editable values disagree:**

```ts
const order = {
  items: [{ priceInCents: 3000 }, { priceInCents: 4000 }],
  totalInCents: 10000,
};
```

**Preferred — the items determine the total:**

```ts
const totalInCents = items.reduce(
  (sum, item) => sum + item.priceInCents,
  0,
);
```

Prevents an independently maintained total from drifting away from its source. This applies to derived totals, not independent business facts such as an agreed historical price.

## 6. Give configuration one owner

Resolve defaults and overrides once. Prevent downstream configuration objects from supplying competing values.

**Bad — the same setting has two owners:**

```ts
const selection = { model: "chosen-model", effort: "high" };
const transport = { endpoint: "/responses", effort: "medium" };

await provider.send({ ...selection, ...transport, prompt });
```

**Preferred — one selection owns model and effort:**

```ts
type Selection = Readonly<{
  model: string;
  effort: "low" | "medium" | "high";
}>;

type TransportOptions = {
  endpoint: string;
  model?: never;
  effort?: never;
};

function connect(selection: Selection, transport: TransportOptions) {
  return {
    send: (prompt: string) => provider.send({
      endpoint: transport.endpoint,
      model: selection.model,
      effort: selection.effort,
      prompt,
    }),
  };
}
```

Prevents typed transport configuration from overriding selection-owned settings. Parse external configuration at entry; do not introduce downstream defaults for those same settings.

## 7. Put shared data invariants in the database

Use database constraints for rules that must hold across concurrent writers.

**Bad — a precheck races with another writer:**

```ts
if (!(await rooms.exists(normalize(name)))) {
  await rooms.insert(name);
}
```

**Preferred — the database owns uniqueness:**

```sql
CREATE TABLE rooms (
  id uuid PRIMARY KEY,
  name text NOT NULL
);

CREATE UNIQUE INDEX rooms_unique_name
ON rooms (lower(trim(name)));
```

Prevents concurrent callers from persisting duplicate normalized names. The application handles a uniqueness conflict as an ordinary outcome.

## 8. Commit related database changes atomically

Put changes that must succeed together in one transaction, using the same transaction throughout.

**Bad — each operation can commit independently:**

```ts
await bookings.cancel(bookingId);
await waitlist.promote(roomId);
```

**Preferred — one transaction owns both database changes:**

```ts
await database.transaction(async tx => {
  await bookings.cancel(tx, bookingId);
  await waitlist.promote(tx, roomId);
});
```

Prevents either database change from committing alone if the other operation fails. Transaction atomicity does not by itself enforce concurrency rules or make external effects such as email atomic.

## 9. Construct structured values through native interfaces

Keep data separate from executable syntax. Use parameterized queries and serializers instead of string concatenation.

**Bad — values become part of the syntax:**

```ts
await database.query(`SELECT * FROM rooms WHERE name = '${roomName}'`);
const body = `{"roomName":"${roomName}"}`;
```

**Preferred — native interfaces own the structure and escaping:**

```ts
await database.query(
  "SELECT * FROM rooms WHERE name = $1",
  [roomName],
);
const body = JSON.stringify({ roomName });
```

Prevents a room name from becoming SQL syntax or breaking JSON string escaping. Parameterization applies to values; dynamic identifiers need their own structured handling.

## 10. Expose complete operations instead of caller coordination

Keep required sequencing and cleanup with the owner that understands them. Keep lower-level steps internal when callers do not need them.

**Bad — every caller assembles the lifecycle:**

```ts
const session = await openSession();
await configure(session, options);
await authenticate(session);
await send(session, prompt);
await closeSession(session);
```

**Preferred — expose the operation, not its lifecycle parts:**

```ts
function createAgent(transport: Transport) {
  return {
    async run(options: Options, prompt: string) {
      const session = await transport.open();
      try {
        await session.configure(options);
        await session.authenticate();
        return await session.send(prompt);
      } finally {
        await session.close();
      }
    },
  };
}
```

Prevents callers using this interface from omitting or reordering the session steps. The implementation owns the sequence once rather than reproducing it in every caller.

## 11. Tie resource lifetime to its owning scope

Use scoped resource management instead of requiring every caller to remember cleanup.

**Bad — an exception bypasses the close:**

```ts
const file = await openFile(path);
await consume(file);
await file.close();
```

**Preferred — language ownership handles the lifetime:**

```rust
{
    let file = std::fs::File::open("input.txt")?;
    consume(&file)?;
} // File is dropped here, including on an early return.
```

Prevents forgetting to release the file on ordinary scope exit. In JavaScript, a scoped helper with `try/finally` provides cleanup ownership; it does not provide Rust's compile-time restrictions on escaping references. Abrupt process termination remains a platform concern.

## 12. Protect internal state behind meaningful transitions

Keep mutable internals inaccessible to callers and represent valid transitions as complete state changes.

**Bad — callers can leave state inconsistent:**

```ts
booking.status = "cancelled";
booking.cancelledAt = undefined;
```

**Preferred — private state and an explicit alternative:**

```ts
class Booking {
  #state:
    | { kind: "confirmed" }
    | { kind: "cancelled"; cancelledAt: Date };

  constructor() {
    this.#state = { kind: "confirmed" };
  }

  cancel(now: Date) {
    this.#state = { kind: "cancelled", cancelledAt: now };
  }
}
```

Prevents callers from independently changing cancellation fields and prevents the internal type from representing cancellation without a timestamp. Domain-specific restrictions on cancellation belong in the operation.

## 13. Handle alternatives exhaustively

Make new alternatives identify the code that must handle them instead of silently falling through a default.

**Bad — an added state silently receives an unrelated label:**

```ts
function label(state: State): string {
  if (state === "running") return "Working";
  return "Waiting";
}
```

**Preferred — every alternative is explicit:**

```ts
type State = "pending" | "running" | "completed";

function label(state: State): string {
  switch (state) {
    case "pending": return "Waiting";
    case "running": return "Working";
    case "completed": return "Done";
  }
  const unreachable: never = state;
  return unreachable;
}
```

Prevents adding another typed state without addressing it here: the assignment to `never` fails until the new alternative is handled.

## 14. Separate decisions from effects through dependency boundaries

Build decisions as values. Keep execution with the owner of filesystem, network and database effects.

**Bad — choosing what to do also performs it:**

```ts
async function decideRetry(attempt: number, maximum: number) {
  if (attempt < maximum) {
    await provider.send(request);
  }
}
```

**Preferred — the decision module has no provider dependency:**

```ts
// Decision module: only domain inputs and values.
function chooseRetry(attempt: number, maximum: number) {
  return attempt < maximum
    ? { kind: "retry" as const, delayMs: 1000 }
    : { kind: "stop" as const };
}

// Execution owner interprets the returned decision.
const decision = chooseRetry(attempt, maximum);
```

A module or capability boundary that excludes provider access prevents decision code from directly sending requests. Calling a function pure is not enforcement; the guarantee depends on the actual dependencies and capabilities available to it.

## 15. Give independent writers separate writable state

Give independent writers isolated working state rather than relying on coordination around shared mutable files.

**Bad — independent writers mutate the same checkout:**

```text
Worker A ─┐
          ├─ shared checkout and node_modules
Worker B ─┘
```

**Preferred — each writer has its own writable checkout:**

```text
Worker A → worktree A
Worker B → worktree B
Integrator → combines their commits
```

Separate directories prevent accidental collisions through the workers' ordinary working paths. Enforced write boundaries additionally prevent access to the other checkout. Shared ports, databases and external resources retain their own ownership requirements.

## Scope of the guarantee

State precisely what the design prevents. Types constrain typed callers; database constraints govern database writes; transactions group database changes. Do not present a naming convention or an instruction to behave correctly as an enforced guarantee.

Prefer removing the opportunity for a mistake. Preserve necessary boundary validation and behavior the design cannot guarantee.

## Further reading

- [Scott Wlaschin: Making illegal states unrepresentable](https://fsharpforfunandprofit.com/posts/designing-with-types-making-illegal-states-unrepresentable/)
- [Alexis King: Parse, don't validate](https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/)
- [The Rust Programming Language: Ownership](https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html)
- [Gary Bernhardt: Functional Core, Imperative Shell](https://www.destroyallsoftware.com/screencasts/catalog/functional-core-imperative-shell)
- [PostgreSQL: Constraints](https://www.postgresql.org/docs/16/ddl-constraints.html)
