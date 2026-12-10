/**
 * MongoDB-backed store for prompts pending payment.
 * Keyed by email so when Dodo redirects with ?status=success&email=... we can look up and send.
 * TTL 1 hour (MongoDB expireAfterSeconds); entry is removed after email is sent.
 */

import { dbModel } from "./db";
import { PendingPrompt as PendingPromptModel } from "@/models/PendingPrompt";

export interface PendingPromptData {
  prompt: string;
  name?: string;
  brandName?: string;
}

export async function setPendingPrompt(
  email: string,
  prompt: string,
  name?: string,
  brandName?: string
): Promise<void> {
  const PendingPrompt = await dbModel(PendingPromptModel);
  const key = email.toLowerCase().trim();
  await PendingPrompt.findOneAndUpdate(
    { email: key },
    {
      $set: {
        email: key,
        prompt,
        name: name?.trim() || undefined,
        brandName: brandName?.trim() || undefined,
        createdAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );
}

export async function getAndDeletePendingPrompt(
  email: string
): Promise<PendingPromptData | null> {
  const PendingPrompt = await dbModel(PendingPromptModel);
  const key = email.toLowerCase().trim();
  const doc = await PendingPrompt.findOneAndDelete({ email: key });
  if (!doc) return null;
  return {
    prompt: doc.prompt,
    name: doc.name,
    brandName: doc.brandName,
  };
}
