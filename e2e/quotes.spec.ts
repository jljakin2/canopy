import { expect, test } from "@playwright/test";

import { quoteRange, storedBody, toUtf16 } from "../src/lib/code-points";

import { type Account, adminClient, createAccount, deleteAccount, ok } from "./support/accounts";

// A quote is in its transcript character for character, and nobody can alter it.

const body = storedBody(
  "Interviewer (00:12): How did you find out?\r\n\r\n" +
    "Zoë 👩🏽‍🔧 (00:15): Honestly? 😬 We found the flat  when the next customer was… loading it.\r\n" +
    "Rene\u0301 (00:31): C\u2019est ça. \"Nobody tells the yard\" — 日本語 too, naïve café 🚜🚜.\n",
);

let account: Account;
let sourceId: string;

const insert = (kind: string, startAt: number, endAt: number, text: string, source = sourceId) =>
  account.supabase
    .from("pieces")
    .insert({ workspace_id: account.workspaceId, source_id: source, kind, start_at: startAt, end_at: endAt, text })
    .select("*")
    .single();

test.beforeAll(async () => {
  account = await createAccount();
  sourceId = ok(
    await account.supabase
      .from("sources")
      .insert({ workspace_id: account.workspaceId, kind: "transcript", title: "A call", body })
      .select("id")
      .single(),
  ).id;
});

test.afterAll(async () => {
  if (account) await deleteAccount(account.id);
});

test("a selection is kept exactly and opens back at its place", async () => {
  expect(ok(await account.supabase.from("sources").select("body").eq("id", sourceId).single()).body).toBe(body);
  for (const words of [
    "We found the flat  when the next customer was… loading it.",
    "😬",
    "👩🏽‍🔧",
    "Rene\u0301 (00:31): C\u2019est ça.",
    "日本語 too, naïve café 🚜🚜.",
    "loading it.\nRene\u0301",
    body.trim(),
  ]) {
    const from = body.indexOf(words);
    const range = quoteRange(body, from, from + words.length)!;
    expect(range.text).toBe(words);
    const kept = ok(await insert("quote", range.startAt, range.endAt, range.text));
    expect(kept.text).toBe(words);
    expect(body.slice(toUtf16(body, kept.start_at), toUtf16(body, kept.end_at))).toBe(words);
    expect(toUtf16(body, kept.start_at)).toBe(from);
  }
});

test("a selection never cuts an emoji in half or keeps the space around it", () => {
  const at = body.indexOf("😬");
  expect(quoteRange(body, at + 1, at + 1 + 4)?.text).toBe("😬 We");
  expect(quoteRange(body, at + 1, at - 1)?.text).toBe("😬");
  expect(quoteRange(body, at + 2, at + 3)).toBeNull();
});

test("words that are not at that place are refused", async () => {
  const { startAt, endAt, text } = quoteRange(body, body.indexOf("We found"), body.indexOf("We found") + 17)!;
  expect(text).toBe("We found the flat");
  const refused = [
    insert("quote", startAt, endAt, "We found the Flat"),
    insert("quote", startAt + 1, endAt + 1, text),
    insert("quote", startAt, endAt + 1, text),
    // The same letters to a reader, but not the same characters.
    insert("quote", 0, body.length, body.normalize("NFC")),
    insert("quote", body.length + 5, body.length + 9, "loading"),
    insert("observation", startAt, endAt, text),
  ];
  for (const { error } of await Promise.all(refused)) expect(error?.code).toBe("23514");
});

test("a kept quote and its transcript cannot be altered, even with the secret key", async () => {
  const words = "Nobody tells the yard";
  const range = quoteRange(body, body.indexOf(words), body.indexOf(words) + words.length)!;
  const kept = ok(await insert("quote", range.startAt, range.endAt, range.text));
  for (const { supabase, code } of [
    { supabase: account.supabase, code: "42501" },
    { supabase: adminClient(), code: "23514" },
  ]) {
    for (const change of [{ text: "Everybody tells the yard" }, { start_at: 0 }, { end_at: 400 }]) {
      expect((await supabase.from("pieces").update(change).eq("id", kept.id)).error?.code).toBe(code);
    }
    expect((await supabase.from("sources").update({ body: "Changed" }).eq("id", sourceId)).error?.code).toBe(code);
  }
  expect(ok(await account.supabase.from("pieces").select("*").eq("id", kept.id).single())).toEqual(kept);
});

test("deleting an interview takes its quotes and keeps how a principle changed", async () => {
  const { supabase, workspaceId: workspace_id } = account;
  const icp = ok(await supabase.from("icps").insert({ workspace_id, name: "Rental firm" }).select("id").single()).id;
  const source = ok(
    await supabase.from("sources").insert({ workspace_id, kind: "transcript", title: "Another", body: "It was late." }).select("id").single(),
  ).id;
  const piece = ok(await insert("quote", 0, 12, "It was late.", source)).id;
  const belief = ok(await supabase.from("beliefs").insert({ workspace_id, piece_id: piece, before_text: "On time" }).select("id").single()).id;
  const support = () => supabase.rpc("answer_belief", { p_belief: belief, p_now: "Late", p_effect: "new", p_statement: "Late", p_icp: icp });

  // A request cannot hold up a principle, before or after.
  ok(await supabase.from("pieces").update({ what: "request" }).eq("id", piece).select());
  expect((await support()).error?.code).toBe("23514");
  ok(await supabase.from("pieces").update({ what: "happened" }).eq("id", piece).select());
  const principle = ok(await support());
  expect((await supabase.from("pieces").update({ what: "request" }).eq("id", piece)).error?.code).toBe("23514");

  ok(await supabase.rpc("change_principle", { p_principle: principle, p_seen: "Late", p_statement: "Always late", p_why: "Seen", p_belief: belief }));
  expect((await supabase.from("sources").delete().eq("id", source)).error).toBeNull();
  expect(ok(await adminClient().from("pieces").select("id").eq("source_id", source))).toEqual([]);
  const history = ok(await supabase.from("principle_changes").select("*").eq("principle_id", principle).single());
  expect(history).toMatchObject({ statement_before: "Late", statement_after: "Always late", cause: "belief", belief_id: null });
});
