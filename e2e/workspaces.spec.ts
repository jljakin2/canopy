import { expect, test } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";

import { type Account, adminClient, anonClient, createAccount, deleteAccount, localUrl, ok, secretKey } from "./support/accounts";

// A second account, or nobody, cannot read or change any row of the first's.
// The first account holds a row in every table, made as the app makes it.

test.describe.configure({ mode: "serial" });

let first: Account;
let second: Account;
let tables: string[];
let views: string[];
let ids: Record<"icp" | "person" | "journey" | "step" | "account" | "source" | "request" | "happened" | "belief" | "principle" | "decision", string>;

// Tables are named at run time here, which the typed client does not allow.
const loose = (account: Pick<Account, "supabase">) => account.supabase as unknown as SupabaseClient;
const everything = async () => {
  const admin = adminClient() as unknown as SupabaseClient;
  const rows: Record<string, unknown[]> = {};
  for (const table of tables) {
    const mine = table === "workspaces" ? "id" : "workspace_id";
    rows[table] = ok(await admin.from(table).select("*").eq(mine, first.workspaceId).order("created_at"));
  }
  return rows;
};

test.beforeAll(async () => {
  // Every table and view the API exposes, so a table added later is covered or fails here.
  const api = await fetch(`${localUrl()}/rest/v1/`, { headers: { apikey: secretKey() } });
  const { paths } = (await api.json()) as { paths: Record<string, Record<string, unknown>> };
  const exposed = Object.keys(paths).filter((path) => path !== "/" && !path.startsWith("/rpc/"));
  views = ["principle_basis", "principle_evidence", "review_pieces"];
  tables = exposed.map((path) => path.slice(1)).filter((name) => !views.includes(name));

  [first, second] = await Promise.all([createAccount(), createAccount()]);
  const { supabase, workspaceId: workspace_id } = first;
  const one = async (answer: PromiseLike<{ data: { id: string } | null; error: { message: string } | null }>) =>
    ok(await answer).id;

  const icp = await one(supabase.from("icps").insert({ workspace_id, name: "Regional rental firm" }).select("id").single());
  const person = await one(supabase.from("people").insert({ workspace_id, icp_id: icp, name: "Yard worker" }).select("id").single());
  const journey = await one(supabase.from("journeys").insert({ workspace_id, icp_id: icp, name: "Get a machine back" }).select("id").single());
  const step = await one(
    supabase.from("steps").insert({ workspace_id, icp_id: icp, journey_id: journey, name: "Check it in" }).select("id").single(),
  );
  const account = await one(supabase.from("accounts").insert({ workspace_id, name: "Dunmore Hire", icp_id: icp }).select("id").single());
  const body = "We found the flat when it was being loaded.\nJust add more alerts.";
  const source = await one(
    supabase.from("sources").insert({ workspace_id, kind: "transcript", title: "A call", account_id: account, body }).select("id").single(),
  );
  const keep = (text: string) =>
    one(
      supabase
        .from("pieces")
        .insert({ workspace_id, source_id: source, kind: "quote", start_at: body.indexOf(text), end_at: body.indexOf(text) + text.length, text })
        .select("id")
        .single(),
    );
  const happened = await keep("We found the flat when it was being loaded.");
  const request = await keep("Just add more alerts.");
  ok(await supabase.from("pieces").update({ what: "happened", icp_id: icp, person_id: person, step_id: step }).eq("id", happened).select());
  ok(await supabase.from("pieces").update({ what: "request", icp_id: icp }).eq("id", request).select());
  ok(await supabase.rpc("resolve_request", { p_piece: request, p_title: "Behind it", p_really: "Nobody tells the yard.", p_shown_by: "A visit" }));
  const belief = await one(
    supabase.from("beliefs").insert({ workspace_id, piece_id: happened, before_text: "They check every machine." }).select("id").single(),
  );
  const principle = ok(
    await supabase.rpc("answer_belief", { p_belief: belief, p_now: "They do not.", p_effect: "new", p_statement: "Faults surface late", p_icp: icp }),
  );
  const decision = ok(
    await supabase.rpc("record_decision", { p_workspace: workspace_id, p_title: "Show faults", p_kind: "product", p_note: "", p_principles: [principle] }),
  );
  ok(
    await supabase.rpc("change_principle", {
      p_principle: principle, p_seen: "Faults surface late", p_statement: "Faults surface at the next rental", p_why: "Clearer", p_belief: belief,
    }),
  );
  ids = { icp, person, journey, step, account, source, request, happened, belief, principle, decision };
});

test.afterAll(async () => {
  await Promise.all([first, second].filter(Boolean).map(({ id }) => deleteAccount(id)));
});

test("a second account and a signed-out visitor read nothing of the first's", async () => {
  const rows = await everything();
  for (const [table, held] of Object.entries(rows)) {
    expect(held.length, `the first account has a row in ${table}`).toBeGreaterThan(0);
  }
  for (const name of [...tables, ...views]) {
    const mine = name === "workspaces" ? "id" : "workspace_id";
    const own = ok(await loose(first).from(name).select("*").eq(mine, first.workspaceId));
    expect(own.length, `the first account reads its own ${name}`).toBeGreaterThan(0);
    const seen = ok(await loose(second).from(name).select("*").eq(mine, first.workspaceId));
    expect(seen, `the second account reads ${name}`).toEqual([]);
    const out = await anonClient().from(name as "icps").select("*");
    expect(out.error?.code, `a signed-out visitor reads ${name}`).toBe("42501");
  }
});

test("a second account and a signed-out visitor change nothing of the first's", async () => {
  const before = await everything();
  for (const visitor of [loose(second), anonClient() as unknown as SupabaseClient]) {
    for (const table of tables) {
      const mine = table === "workspaces" ? "id" : "workspace_id";
      for (const row of before[table] as Record<string, unknown>[]) {
        // One column at a time: a refused column would hide an open one beside it.
        for (const [column, value] of Object.entries(row)) {
          await visitor.from(table).update({ [column]: value === null ? "x" : null }).eq(mine, first.workspaceId);
          await visitor.from(table).update({ [column]: typeof value === "string" ? `${value}!` : value }).eq(mine, first.workspaceId);
        }
        const copy = Object.fromEntries(Object.entries(row).filter(([column]) => column !== "id" && column !== "created_at"));
        expect((await visitor.from(table).insert(copy)).error, `inserting into the first's ${table}`).not.toBeNull();
      }
      await visitor.from(table).delete().eq(mine, first.workspaceId);
    }
    const calls: [string, Record<string, unknown>][] = [
      ["change_principle", { p_principle: ids.principle, p_seen: "Faults surface at the next rental", p_statement: "Mine", p_why: "Mine" }],
      ["resolve_request", { p_piece: ids.request, p_title: "Mine", p_really: "Mine", p_shown_by: "Mine" }],
      ["answer_belief", { p_belief: ids.belief, p_now: "Mine" }],
      ["edit_text", { p_table: "icps", p_column: "name", p_id: ids.icp, p_seen: "Regional rental firm", p_text: "Mine" }],
      ["write_missing_principle", { p_decision: ids.decision, p_statement: "Mine", p_icp: ids.icp }],
      ["record_decision", { p_workspace: second.workspaceId, p_title: "Show faults", p_kind: "product", p_note: "", p_principles: [], p_id: ids.decision }],
      ["record_decision", { p_workspace: first.workspaceId, p_title: "Mine", p_kind: "product", p_note: "", p_principles: [] }],
    ];
    for (const [name, args] of calls) {
      expect((await visitor.rpc(name, args)).error, `${name} on the first's rows`).not.toBeNull();
    }
    await visitor.rpc("order_steps", { p_journey: ids.journey, p_steps: [ids.step] });
  }
  expect(await everything()).toEqual(before);
});

test("a second account cannot point its own rows at the first's", async () => {
  const { supabase, workspaceId: workspace_id } = second;
  const icp = ok(await supabase.from("icps").insert({ workspace_id, name: "Own" }).select("id").single()).id;
  const attempts = [
    supabase.from("people").insert({ workspace_id, icp_id: ids.icp, name: "x" }),
    supabase.from("steps").insert({ workspace_id, icp_id: icp, journey_id: ids.journey, name: "x" }),
    supabase.from("accounts").insert({ workspace_id, icp_id: ids.icp, name: "x" }),
    supabase.from("sources").insert({ workspace_id, account_id: ids.account, kind: "transcript", title: "x", body: "x" }),
    supabase.from("pieces").insert({ workspace_id, source_id: ids.source, kind: "quote", start_at: 0, end_at: 2, text: "We" }),
    supabase.from("beliefs").insert({ workspace_id, piece_id: ids.happened, before_text: "x" }),
    supabase.from("principles").insert({ workspace_id, icp_id: icp, person_id: ids.person, statement: "x" }),
    supabase.from("decision_principles").insert({ workspace_id, decision_id: ids.decision, principle_id: ids.principle }),
  ];
  for (const { error } of await Promise.all(attempts)) expect(error?.code).toBe("23503");
});
