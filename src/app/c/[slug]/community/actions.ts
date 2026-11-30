"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { getPostById } from "@/lib/community";
import { replyDepth } from "@/lib/community-helpers";
import { restrictedAccountCopy, viewerIsBanned } from "@/lib/moderation";
import { verifyTurnstileToken } from "@/lib/turnstile";

export type FormState = { error?: string };

const FLAIRS = ["question", "discussion", "advice", "event"] as const;
type Flair = (typeof FLAIRS)[number];

function readFlair(value: FormDataEntryValue | null): Flair {
  const v = String(value ?? "");
  return (FLAIRS as readonly string[]).includes(v)
    ? (v as Flair)
    : "discussion";
}

/** Create a post. Any signed-in member can post (RLS scopes ownership). */
export async function createPost(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const collegeId = String(formData.get("collegeId") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "")
    .trim()
    .slice(0, 20000);
  const flair = readFlair(formData.get("flair"));

  if (!collegeId) return { error: "Pick a college first." };
  if (title.length < 8 || title.length > 150) {
    return { error: "Titles need 8–150 characters." };
  }

  // Turnstile is enforced only when the server secret is configured.
  const turnstile = await verifyTurnstileToken(
    formData.get("turnstileToken") as string | null,
  );
  if (!turnstile.ok) {
    return { error: "Complete the bot check, then try again." };
  }

  let postId: string | null = null;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data, error } = await supabase
      .from("posts")
      .insert({ college_id: collegeId, user_id: user.id, title, body, flair })
      .select("id")
      .single();
    if (error) {
      if (error.message === "rate_limit:new_account") {
        return {
          error:
            "You've posted a few times already today. New accounts are limited to 3 posts or replies per day for the first week — try again tomorrow.",
        };
      }
      if (error.code === "42501" && (await viewerIsBanned())) {
        return { error: restrictedAccountCopy() };
      }
      return { error: "Could not post. Please try again." };
    }
    postId = data.id;
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e) throw e;
    return { error: "Could not post. Please try again." };
  }

  revalidatePath(`/c/${slug}/community`);
  redirect(`/post/${postId}`);
}

/** Reply to a post (or to a comment, threaded, depth capped at 4). */
export async function createComment(formData: FormData): Promise<void> {
  const postId = String(formData.get("postId") ?? "");
  const parentId = String(formData.get("parentId") ?? "") || null;
  const body = String(formData.get("body") ?? "")
    .trim()
    .slice(0, 8000);
  const slug = String(formData.get("slug") ?? "");
  if (!postId || !body) redirect(`/post/${postId}`);

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    let depth = 0;
    if (parentId) {
      const { data: parent, error } = await supabase
        .from("comments")
        .select("depth, status")
        .eq("id", parentId)
        .eq("post_id", postId)
        .maybeSingle();
      if (error || !parent || parent.status !== "visible") {
        redirect(`/post/${postId}?error=comment-gone`);
      }
      const next = replyDepth(parent.depth);
      if (next === null) redirect(`/post/${postId}?error=depth`);
      depth = next;
    }

    const { error } = await supabase.from("comments").insert({
      post_id: postId,
      parent_id: parentId,
      user_id: user.id,
      body,
      depth,
    });
    if (error) {
      if (error.code === "42501" && (await viewerIsBanned())) {
        redirect(`/post/${postId}?error=restricted`);
      }
      redirect(
        error.message === "rate_limit:new_account"
          ? `/post/${postId}?error=rate-limit`
          : `/post/${postId}?error=reply-failed`,
      );
    }
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e) throw e;
    redirect(`/post/${postId}?error=reply-failed`);
  }

  if (slug) revalidatePath(`/c/${slug}/community`);
  revalidatePath(`/post/${postId}`);
  redirect(`/post/${postId}${parentId ? `#comment-${parentId}` : ""}`);
}

/**
 * Direction-aware vote on a post: clicking the active arrow removes the vote,
 * clicking the other arrow switches it (single UPDATE), no vote inserts.
 * `current` is the viewer's existing vote: "1", "-1" or "0".
 */
export async function togglePostVote(formData: FormData): Promise<void> {
  const targetId = String(formData.get("postId") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const direction = String(formData.get("direction") ?? "1") === "-1" ? -1 : 1;
  const current = Number(formData.get("current") ?? "0");
  if (!targetId) return;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  if (current === direction) {
    await supabase
      .from("votes")
      .delete()
      .eq("user_id", user.id)
      .eq("target_type", "post")
      .eq("target_id", targetId);
  } else if (current === 1 || current === -1) {
    await supabase
      .from("votes")
      .update({ value: direction })
      .eq("user_id", user.id)
      .eq("target_type", "post")
      .eq("target_id", targetId);
  } else {
    await supabase.from("votes").insert({
      user_id: user.id,
      target_type: "post",
      target_id: targetId,
      value: direction,
    });
  }
  if (slug) {
    revalidatePath(`/c/${slug}/community`);
    revalidatePath(`/post/${targetId}`);
  }
}

/** Toggle the viewer's upvote on a comment. */
export async function toggleCommentVote(formData: FormData): Promise<void> {
  const targetId = String(formData.get("commentId") ?? "");
  const postId = String(formData.get("postId") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const direction = String(formData.get("direction") ?? "1") === "-1" ? -1 : 1;
  const current = Number(formData.get("current") ?? "0");
  if (!targetId) return;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  if (current === direction) {
    await supabase
      .from("votes")
      .delete()
      .eq("user_id", user.id)
      .eq("target_type", "comment")
      .eq("target_id", targetId);
  } else if (current === 1 || current === -1) {
    await supabase
      .from("votes")
      .update({ value: direction })
      .eq("user_id", user.id)
      .eq("target_type", "comment")
      .eq("target_id", targetId);
  } else {
    await supabase.from("votes").insert({
      user_id: user.id,
      target_type: "comment",
      target_id: targetId,
      value: direction,
    });
  }
  if (slug) revalidatePath(`/c/${slug}/community`);
  revalidatePath(`/post/${postId}`);
}

/** The asker pins the best answer on their Question post. */
export async function acceptAnswer(formData: FormData): Promise<void> {
  const postId = String(formData.get("postId") ?? "");
  const commentId = String(formData.get("commentId") ?? "");
  const slug = String(formData.get("slug") ?? "");
  if (!postId || !commentId) return;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const post = await getPostById(postId);
  if (!post || post.user_id !== user.id) return;

  const { error } = await supabase
    .from("posts")
    .update({ accepted_comment_id: commentId })
    .eq("id", postId)
    .eq("user_id", user.id)
    .eq("flair", "question");
  if (!error) {
    if (slug) revalidatePath(`/c/${slug}/community`);
    revalidatePath(`/post/${postId}`);
  }
}
