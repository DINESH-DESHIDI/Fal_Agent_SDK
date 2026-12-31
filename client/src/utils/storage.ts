import type { Conversation } from "../types/agent";

const STORAGE_KEY = "ai_creative_agent_conversations_v1";

export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Conversation =>
        Boolean(item) &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        Array.isArray(item.messages)
    );
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]): void {
  try {
    // Strip transient blob: URLs before persisting so restored sessions don't hold broken object URLs
    const sanitized: Conversation[] = conversations.map((conv) => ({
      ...conv,
      messages: conv.messages.map((msg) => ({
        ...msg,
        uploadedImagePreviewUrl: msg.uploadedImagePreviewUrl?.startsWith("blob:")
          ? undefined
          : msg.uploadedImagePreviewUrl,
      })),
    }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function clearAllConversations(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function buildConversationTitle(prompt: string): string {
  const cleaned = prompt.trim().replace(/\s+/g, " ");
  if (cleaned.length <= 42) return cleaned || "Untitled Creative Session";
  return `${cleaned.slice(0, 42).trimEnd()}...`;
}
