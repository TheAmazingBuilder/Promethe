/**
 * Gaia schema blocks - integration: server persistence, validation,
 * duplication, search and isolation (PostgreSQL schema promethe_test).
 * Mirrors gaia-concepts.test.ts for ICT / SMC schemas.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createUserWithDefaults } from "@/server/users";
import {
  createNote,
  duplicateNote,
  getNote,
  searchNotes,
  updateNote,
} from "@/server/gaia";

let userA: { id: string };
let userB: { id: string };

const blankSchema = {
  background: { kind: "blank" },
  elements: [
    { id: "e1", kind: "candle", x: 0.2, w: 0.02, bodyTop: 0.4, bodyBottom: 0.6, wickTop: 0.35, wickBottom: 0.65, bullish: true },
    { id: "e2", kind: "zone", zoneType: "order-block", x: 0.3, y: 0.3, w: 0.25, h: 0.15, label: "OB" },
    { id: "e3", kind: "label", x: 0.7, y: 0.4, text: "BOS" },
  ],
};

const schemaBlock = (id: string, schema: unknown = blankSchema, extra: Record<string, unknown> = {}) => ({
  id,
  type: "schema",
  text: "",
  schema,
  ...extra,
});

beforeAll(async () => {
  const a = await createUserWithDefaults({
    email: "gaia-schema-a@test.local",
    password: "Test1234!test",
    displayName: "Gaia Schema A",
    timezone: "America/Toronto",
    baseCurrency: "USD",
    locale: "en",
  });
  userA = a.user;
  const b = await createUserWithDefaults({
    email: "gaia-schema-b@test.local",
    password: "Test1234!test",
    displayName: "Gaia Schema B",
    timezone: "America/Toronto",
    baseCurrency: "USD",
    locale: "en",
  });
  userB = b.user;
});

afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: [userA.id, userB.id] } } });
});

describe("Gaia schema persistence", () => {
  it("round-trips a blank schema block through create and read", async () => {
    const created = await createNote(userA.id, {
      title: "Schema study",
      blocks: [
        { id: "b1", type: "paragraph", text: "Before" },
        schemaBlock("b2"),
        { id: "b3", type: "paragraph", text: "After" },
      ],
    });
    const read = await getNote(userA.id, created.note.id);
    expect(read.note.blocks.map((b) => b.id)).toEqual(["b1", "b2", "b3"]);
    expect(read.note.blocks[1]).toMatchObject({ type: "schema" });
    expect(read.note.blocks[1].schema?.elements).toHaveLength(3);
    expect(read.note.blocks[1].schema?.elements[1]).toMatchObject({ kind: "zone", zoneType: "order-block" });
  });

  it("round-trips an image background schema with its source", async () => {
    const created = await createNote(userA.id, {
      title: "Chart markup",
      blocks: [
        schemaBlock(
          "b1",
          { background: { kind: "image", width: 1600, height: 900 }, elements: [{ id: "e1", kind: "label", x: 0.5, y: 0.5, text: "CHoCH" }] },
          { src: "data:image/png;base64,AAAA", caption: "XAUUSD H1" },
        ),
      ],
    });
    const read = await getNote(userA.id, created.note.id);
    expect(read.note.blocks[0].src).toBe("data:image/png;base64,AAAA");
    expect(read.note.blocks[0].schema?.background).toMatchObject({ kind: "image", width: 1600, height: 900 });
    expect(read.note.blocks[0].caption).toBe("XAUUSD H1");
  });

  it("rejects an invalid schema at the server boundary", async () => {
    const created = await createNote(userA.id, {
      title: "Bad schema",
      blocks: [{ id: "b1", type: "paragraph", text: "x" }],
    });
    await expect(
      updateNote(userA.id, created.note.id, {
        blocks: [
          schemaBlock("b1", {
            background: { kind: "blank" },
            elements: [{ id: "e1", kind: "label", x: 2, y: 0.5, text: "BOS" }],
          }),
        ],
      }),
    ).rejects.toThrow();
    await expect(
      updateNote(userA.id, created.note.id, {
        blocks: [schemaBlock("b1", { background: { kind: "image", width: 800, height: 600 }, elements: [] })],
      }),
    ).rejects.toThrow();
    const read = await getNote(userA.id, created.note.id);
    expect(read.note.blocks[0].type).toBe("paragraph");
  });

  it("drops a src smuggled onto a blank schema", async () => {
    const created = await createNote(userA.id, {
      title: "Blank with src",
      blocks: [schemaBlock("b1", blankSchema, { src: "https://example.com/evil.png" })],
    });
    const read = await getNote(userA.id, created.note.id);
    expect(read.note.blocks[0]).toMatchObject({ type: "schema" });
    expect(read.note.blocks[0]).not.toHaveProperty("src");
  });

  it("keeps the schema on duplication, with fresh block ids", async () => {
    const created = await createNote(userA.id, {
      title: "Original schema",
      blocks: [schemaBlock("b1")],
    });
    const copy = await duplicateNote(userA.id, created.note.id, {});
    expect(copy.note.blocks[0]).toMatchObject({ type: "schema" });
    expect(copy.note.blocks[0].schema?.elements).toHaveLength(3);
    expect(copy.note.blocks[0].id).not.toBe("b1");
  });

  it("finds a note by schema label text", async () => {
    const created = await createNote(userA.id, {
      title: "Label search",
      blocks: [
        schemaBlock("b1", {
          background: { kind: "blank" },
          elements: [{ id: "e1", kind: "text", x: 0.5, y: 0.5, text: "Judas swing into the kill zone" }],
        }),
      ],
    });
    const { results } = await searchNotes(userA.id, "Judas swing");
    expect(results.find((r) => r.id === created.note.id)).toBeDefined();
  });

  it("round-trips V2 rotation and crop fields", async () => {
    const created = await createNote(userA.id, {
      title: "V2 schema",
      blocks: [
        schemaBlock(
          "b1",
          {
            background: { kind: "image", width: 1600, height: 900, crop: { x: 0.25, y: 0.1, w: 0.5, h: 0.4 } },
            elements: [
              { id: "e1", kind: "line", x1: 0.1, y1: 0.5, x2: 0.9, y2: 0.5, rotation: -30, label: "BSL" },
              { id: "e2", kind: "label", x: 0.5, y: 0.3, text: "BOS", rotation: 45 },
              { id: "e3", kind: "candle", x: 0.4, w: 0.04, bodyTop: 0.4, bodyBottom: 0.6, wickTop: 0.35, wickBottom: 0.65, bullish: false },
            ],
          },
          { src: "data:image/png;base64,AAAA", caption: "Cropped chart" },
        ),
      ],
    });
    const read = await getNote(userA.id, created.note.id);
    expect(read.note.blocks[0].schema?.background).toMatchObject({
      kind: "image",
      crop: { x: 0.25, y: 0.1, w: 0.5, h: 0.4 },
    });
    expect(read.note.blocks[0].schema?.elements[0]).toMatchObject({ kind: "line", rotation: -30 });
    expect(read.note.blocks[0].schema?.elements[1]).toMatchObject({ kind: "label", rotation: 45 });
    expect(read.note.blocks[0].schema?.elements[2]).toMatchObject({ kind: "candle", w: 0.04 });
  });

  it("rejects V2 fields outside their bounds at the server boundary", async () => {
    const created = await createNote(userA.id, {
      title: "Bad V2 schema",
      blocks: [{ id: "b1", type: "paragraph", text: "x" }],
    });
    await expect(
      updateNote(userA.id, created.note.id, {
        blocks: [
          schemaBlock("b1", {
            background: { kind: "blank" },
            elements: [{ id: "e1", kind: "label", x: 0.5, y: 0.5, text: "BOS", rotation: 270 }],
          }),
        ],
      }),
    ).rejects.toThrow();
    await expect(
      updateNote(userA.id, created.note.id, {
        blocks: [
          schemaBlock(
            "b1",
            { background: { kind: "image", width: 800, height: 600, crop: { x: 0.7, y: 0, w: 0.5, h: 0.5 } }, elements: [] },
            { src: "data:image/png;base64,AAAA" },
          ),
        ],
      }),
    ).rejects.toThrow();
    const read = await getNote(userA.id, created.note.id);
    expect(read.note.blocks[0].type).toBe("paragraph");
  });

  it("isolates schema notes between users", async () => {
    const created = await createNote(userA.id, {
      title: "Private schema",
      blocks: [schemaBlock("b1")],
    });
    await expect(getNote(userB.id, created.note.id)).rejects.toThrow();
    await expect(
      updateNote(userB.id, created.note.id, { blocks: [schemaBlock("b1")] }),
    ).rejects.toThrow();
  });
});
