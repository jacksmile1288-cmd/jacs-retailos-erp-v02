import { InternalChatMessage } from '../types';

const SEED_ID_PREFIXES = ['chat-seed-', 'seed-', 'demo-', 'dummy-'];

export function isSeedOrDummyChatMessage(msg: InternalChatMessage | null | undefined): boolean {
  if (!msg || typeof msg !== 'object') return true;
  const idLower = String(msg.id || '').trim().toLowerCase();
  if (idLower && SEED_ID_PREFIXES.some((prefix) => idLower.startsWith(prefix))) {
    return true;
  }
  const meta = msg as InternalChatMessage & {
    isSeed?: boolean;
    isDemo?: boolean;
    isDummy?: boolean;
  };
  return Boolean(meta.isSeed || meta.isDemo || meta.isDummy);
}

export function isBotOrInfoChatMessage(msg: InternalChatMessage | null | undefined): boolean {
  if (!msg || typeof msg !== 'object') return true;
  if (msg.isInfoBot) return true;
  if (String(msg.mode || '').trim().toUpperCase() === 'INFO') return true;
  if (String(msg.threadId || '').trim().toLowerCase() === 'info-assistant') return true;
  if (String(msg.senderId || '').trim().toLowerCase() === 'jacs-info-bot') return true;
  if (String(msg.senderRole || '').trim().toUpperCase() === 'SYSTEM') return true;
  return false;
}

export function filterRealTeamChatMessages(
  messages: InternalChatMessage[] | null | undefined
): InternalChatMessage[] {
  if (!Array.isArray(messages)) return [];
  return messages.filter((msg) => !isSeedOrDummyChatMessage(msg));
}

export function isUnreadRealTeamChatMessage(
  msg: InternalChatMessage | null | undefined,
  readerKey: string,
  currentUserId?: string | null
): boolean {
  if (isSeedOrDummyChatMessage(msg)) return false;
  if (isBotOrInfoChatMessage(msg)) return false;
  if (!msg) return false;

  const senderId = String(msg.senderId || '').trim();
  if (senderId === readerKey) return false;
  if (currentUserId && senderId === currentUserId) return false;

  const readBy = Array.isArray(msg.readBy) ? msg.readBy : [];
  if (readBy.includes(readerKey)) return false;
  if (currentUserId && readBy.includes(currentUserId)) return false;

  return true;
}
