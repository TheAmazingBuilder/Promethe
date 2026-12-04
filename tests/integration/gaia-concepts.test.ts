/**
 * Gaia concept blocks - integration: server persistence, validation,
 * duplication, versions, search and isolation (PostgreSQL schema
 * promethe_test). Mirrors gaia-patterns.test.ts for ICT / SMC concepts.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createUserWithDefaults } from "@/server/users";
import {
  createNote,
  duplicateNote,
  getNote,
  getVersion,
  listVersions,
  restoreVersion,
  searchNotes,
  updateNote,
} from "@/server/gaia";

let userA: { id: string };
let userB: { id: string };

const conceptBlock = (id: string, conceptId: string) => ({
  id,
  type: "concept",
  text: "",
  conceptId,
});

beforeAll(async () => {
  const a = await createUserWithDefaults({
    email: "gaia-concepts-a@test.local",
    password: "Test1234!test",
    displayName: "Gaia Concepts A",
    timezone: "America/Toronto",
    baseCurrency: "USD",
    locale: "en",
  });
  userA = a.user;
  const b = await createUserWithDefaults({
    email: "gaia-concepts-b@test.local",
    password: "Test1234!test",
    displayName: "Gaia Concepts B",
    timezone: "America/Toronto",
    baseCurrency: "USD",
    locale: "en",
  });
  userB = b.user;
});

afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: [userA.id, userB.id] } } });
});

describe("Gaia concept persistence", () => {
  it("round-trips a concept block through create and read, preserving id and order", async () => {
    const created = await createNote(userA.id, {
      title: "FVG study",
      blocks: [
        { id: "b1", type: "paragraph", text: "Before" },
        conceptBlock("b2", "fair-value-gap"),
        { id: "b3", type: "paragraph", text: "After" },
      ],
    });
    const read = await getNote(userA.id, created.note.id);
    expect(read.note.blocks.map((b) => b.id)).toEqual(["b1", "b2", "b3"]);
    expect(read.note.blocks[1]).toMatchObject({ type: "concept", conceptId: "fair-value-gap" });
  });

  it("rejects an unknown concept id at the server boundary", async () => {
    const created = await createNote(userA.id, {
      title: "Bad concept",
      blocks: [{ id: "b1", type: "paragraph", text: "x" }],
    });
    await expect(
      updateNote(userA.id, created.note.id, {
        blocks: [conceptBlock("b1", "not-a-concept")],
      }),
    ).rejects.toThrow();
    const read = await getNote(userA.id, created.note.id);
    expect(read.note.blocks).toHaveLength(1);
    expect(read.note.blocks[0].type).toBe("paragraph");
  });

  it("drops an image source smuggled into a concept block", async () => {
    const created = await createNote(userA.id, {
      title: "Concept with src",
      blocks: [
        {
          ...conceptBlock("b1", "order-block"),
          src: "https://example.com/evil.png",
        },
      ],
    });
    const read = await getNote(userA.id, created.note.id);
    expect(read.note.blocks[0]).toMatchObject({ type: "concept", conceptId: "order-block" });
    expect(read.note.blocks[0]).not.toHaveProperty("src");
  });

  it("keeps the concept id on duplication, with fresh block ids", async () => {
    const created = await createNote(userA.id, {
      title: "Original concept",
      blocks: [conceptBlock("b1", "liquidity-sweep")],
    });
    const copy = await duplicateNote(userA.id, created.note.id, {});
    expect(copy.note.blocks[0]).toMatchObject({ type: "concept", conceptId: "liquidity-sweep" });
    expect(copy.note.blocks[0].id).not.toBe("b1");
  });

  it("finds a note by concept name even when the concept block text is empty", async () => {
    const created = await createNote(userA.id, {
      title: "Concept only",
      blocks: [conceptBlock("b1", "order-block")],
    });
    const { results, total } = await searchNotes(userA.id, "Order Block");
    expect(total).toBeGreaterThanOrEqual(1);
    const found = results.find((r) => r.id === created.note.id);
    expect(found).toBeDefined();
    expect(found!.snippet).toContain("Order Block");
    expect(results.filter((r) => r.id === created.note.id)).toHaveLength(1);
  });

  it("keeps the concept id through version snapshot and restore", async () => {
    const created = await createNote(userA.id, {
      title: "Versioned concept",
      blocks: [conceptBlock("b1", "bos")],
    });
    await updateNote(userA.id, created.note.id, {
      title: "Versioned concept (edited)",
      blocks: [
        conceptBlock("b1", "bos"),
        { id: "b2", type: "paragraph", text: "added later" },
      ],
    });
    const { versions } = await listVersions(userA.id, created.note.id);
    expect(versions.length).toBeGreaterThanOrEqual(1);
    const restored = await restoreVersion(userA.id, created.note.id, versions[0].id);
    expect(restored.note.blocks[0]).toMatchObject({ type: "concept", conceptId: "bos" });
    const detail = await getVersion(userA.id, created.note.id, versions[0].id);
    expect(detail.version.blocks[0]).toMatchObject({ type: "concept", conceptId: "bos" });
  });

  it("isolates concept notes between users", async () => {
    const created = await createNote(userA.id, {
      title: "Private concept",
      blocks: [conceptBlock("b1", "kill-zones")],
    });
    await expect(getNote(userB.id, created.note.id)).rejects.toThrow();
    await expect(
      updateNote(userB.id, created.note.id, {
        blocks: [conceptBlock("b1", "bos")],
      }),
    ).rejects.toThrow();
    const { results } = await searchNotes(userB.id, "Kill Zones");
    expect(results.find((r) => r.id === created.note.id)).toBeUndefined();
  });
});
