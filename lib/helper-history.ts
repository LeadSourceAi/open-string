import { MAX_HELPER_MESSAGES, MAX_HELPER_TEXT } from "./limits";

export type StoredChatMessage = {
  id: string;
  role: "user" | "helper";
  text: string;
};

export function parseHelperHistory(raw: string | null): StoredChatMessage[] {
  if (!raw || raw.length > 80_000) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const messages: StoredChatMessage[] = [];
    for (const entry of parsed.slice(-MAX_HELPER_MESSAGES)) {
      if (!entry || typeof entry !== "object") continue;
      const item = entry as Record<string, unknown>;
      if (item.role !== "user" && item.role !== "helper") continue;
      if (typeof item.text !== "string" || typeof item.id !== "string") continue;
      messages.push({
        id: item.id.slice(0, 64),
        role: item.role,
        text: item.text.slice(0, MAX_HELPER_TEXT),
      });
    }
    return messages;
  } catch {
    return [];
  }
}
