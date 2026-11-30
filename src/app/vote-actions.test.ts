import { beforeEach, describe, expect, it, vi } from "vitest";

type Query = {
  table: "votes";
  op: "insert" | "update" | "delete";
  payload?: Record<string, unknown>;
  eqs: Array<[string, unknown]>;
};

const queries: Query[] = [];
let currentUser: string | null = "user-1";

/** Awaitable filter chain that records every `.eq`. */
function chain(
  op: "update" | "delete",
  payload: Record<string, unknown> | undefined,
) {
  const q: Query = { table: "votes", op, payload, eqs: [] };
  queries.push(q);
  const obj = {
    eq: (c: string, v: unknown) => {
      q.eqs.push([c, v]);
      return obj;
    },
    then: (resolve: (r: { error: null }) => void) => resolve({ error: null }),
  };
  return obj;
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({
        data: { user: currentUser ? { id: currentUser } : null },
      }),
    },
    from: () => ({
      insert: (payload: Record<string, unknown>) => {
        queries.push({ table: "votes", op: "insert", payload, eqs: [] });
        return Promise.resolve({ error: null });
      },
      update: (payload: Record<string, unknown>) => chain("update", payload),
      delete: () => chain("delete", undefined),
    }),
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: () => {
    throw new Error("redirect to /login");
  },
}));

vi.mock("next/cache", () => ({
  revalidatePath: () => {},
}));

import { togglePostVote } from "@/app/c/[slug]/community/actions";

function form(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

beforeEach(() => {
  queries.length = 0;
  currentUser = "user-1";
});

describe("togglePostVote", () => {
  it("inserts with the submitted direction when the viewer had not voted", async () => {
    await togglePostVote(
      form({ postId: "p1", slug: "iit-delhi", direction: "-1", current: "0" }),
    );
    expect(queries).toHaveLength(1);
    expect(queries[0].op).toBe("insert");
    expect(queries[0].payload).toMatchObject({
      user_id: "user-1",
      target_type: "post",
      target_id: "p1",
      value: -1,
    });
  });

  it("switches with a single update when the viewer voted the other way", async () => {
    await togglePostVote(
      form({ postId: "p1", slug: "iit-delhi", direction: "1", current: "-1" }),
    );
    expect(queries).toHaveLength(1);
    expect(queries[0].op).toBe("update");
    expect(queries[0].payload).toEqual({ value: 1 });
    expect(queries[0].eqs).toEqual([
      ["user_id", "user-1"],
      ["target_type", "post"],
      ["target_id", "p1"],
    ]);
  });

  it("removes the vote when the same arrow is clicked again", async () => {
    await togglePostVote(
      form({ postId: "p1", slug: "iit-delhi", direction: "1", current: "1" }),
    );
    expect(queries).toHaveLength(1);
    expect(queries[0].op).toBe("delete");
    expect(queries[0].eqs).toEqual([
      ["user_id", "user-1"],
      ["target_type", "post"],
      ["target_id", "p1"],
    ]);
  });

  it("does nothing without a target id", async () => {
    await togglePostVote(form({ slug: "iit-delhi" }));
    expect(queries).toHaveLength(0);
  });

  it("redirects to /login for anonymous viewers", async () => {
    currentUser = null;
    await expect(
      togglePostVote(form({ postId: "p1", direction: "1", current: "0" })),
    ).rejects.toThrow("redirect to /login");
  });
});

describe("toggleHelpful", () => {
  let toggleHelpful: (fd: FormData) => Promise<void>;
  beforeEach(async () => {
    ({ toggleHelpful } = await import("@/app/review/actions"));
  });

  it("downvotes a review the viewer had not voted on", async () => {
    await toggleHelpful(
      form({
        reviewId: "r1",
        slug: "iit-delhi",
        direction: "-1",
        current: "0",
      }),
    );
    expect(queries).toHaveLength(1);
    expect(queries[0].op).toBe("insert");
    expect(queries[0].payload).toMatchObject({
      target_type: "review",
      target_id: "r1",
      value: -1,
    });
  });

  it("switches an existing review vote", async () => {
    await toggleHelpful(
      form({
        reviewId: "r1",
        slug: "iit-delhi",
        direction: "-1",
        current: "1",
      }),
    );
    expect(queries[0].op).toBe("update");
    expect(queries[0].payload).toEqual({ value: -1 });
  });
});

describe("toggleCommentVote", () => {
  let toggleCommentVote: (fd: FormData) => Promise<void>;
  beforeEach(async () => {
    ({ toggleCommentVote } = await import("@/app/c/[slug]/community/actions"));
  });

  it("inserts a comment vote with direction", async () => {
    await toggleCommentVote(
      form({
        commentId: "c1",
        postId: "p1",
        slug: "iit-delhi",
        direction: "-1",
        current: "0",
      }),
    );
    expect(queries[0].op).toBe("insert");
    expect(queries[0].payload).toMatchObject({
      target_type: "comment",
      target_id: "c1",
      value: -1,
    });
  });

  it("removes a comment vote when the same direction repeats", async () => {
    await toggleCommentVote(
      form({
        commentId: "c1",
        postId: "p1",
        slug: "iit-delhi",
        direction: "-1",
        current: "-1",
      }),
    );
    expect(queries[0].op).toBe("delete");
  });
});
