// Powered by OnSpace.AI
import React, { createContext, useState, useCallback, useRef, ReactNode } from 'react';
import {
  getChats, getChatById, createChat, deleteChat, updateChatTitle, touchChat, updateChatModel,
  getMessages, saveMessage, deleteMessagesFrom, getMemories, addMemory, deleteMemory,
  Chat, Message, Memory, Role,
} from '@/services/dbService';
import { sendChatMessage, generateImage, detectImageRequest, enhanceImagePrompt } from '@/services/aiService';

export interface ChatContextType {
  chats: Chat[];
  activeChat: Chat | null;
  messages: Message[];
  memories: Memory[];
  loadingChats: boolean;
  loadingMessages: boolean;
  sending: boolean;
  chatsError: string | null;
  memoriesError: string | null;
  refreshChats: () => Promise<void>;
  openChat: (chat: Chat) => Promise<void>;
  openChatById: (chatId: string) => Promise<Chat | null>;
  startNewChat: (roleId?: string) => Promise<Chat>;
  removeChat: (id: string) => Promise<void>;
  sendMessage: (content: string, modeSuffix?: string) => Promise<void>;
  regenerateMessage: (messageId: string, modeSuffix?: string) => Promise<void>;
  setActiveChatModel: (modelId: string) => Promise<void>;
  updateRoleInChats: (role: Role) => void;
  detachRoleFromChats: (roleId: string) => void;
  // Memories
  loadMemories: () => Promise<void>;
  saveMemory: (content: string) => Promise<void>;
  removeMemory: (id: string) => Promise<void>;
}

export const ChatContext = createContext<ChatContextType | undefined>(undefined);

function isTransientMessage(msg: Message): boolean {
  return msg.id === 'thinking' || msg.id.startsWith('error_');
}

export function ChatProvider({ children }: { children: ReactNode }) {
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChat, setActiveChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loadingChats, setLoadingChats] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [chatsError, setChatsError] = useState<string | null>(null);
  const [memoriesError, setMemoriesError] = useState<string | null>(null);

  const messagesRef = useRef<Message[]>([]);
  const memoriesRef = useRef<Memory[]>([]);
  const activeChatIdRef = useRef<string | null>(null);
  const openSeqRef = useRef(0);

  const setMessagesSynced = useCallback((updater: Message[] | ((prev: Message[]) => Message[])) => {
    setMessages((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      messagesRef.current = next;
      return next;
    });
  }, []);

  const refreshChats = useCallback(async () => {
    try {
      setLoadingChats(true);
      setChatsError(null);
      const data = await getChats();
      setChats(data);
    } catch (e: any) {
      console.error('refreshChats error:', e);
      setChatsError(e?.message || 'Не удалось загрузить чаты');
    } finally {
      setLoadingChats(false);
    }
  }, []);

  const openChat = useCallback(async (chat: Chat) => {
    const seq = ++openSeqRef.current;
    activeChatIdRef.current = chat.id;
    setActiveChat(chat);
    setLoadingMessages(true);
    try {
      const [msgs, mems] = await Promise.all([getMessages(chat.id), getMemories()]);
      if (openSeqRef.current !== seq) return;
      setMessagesSynced(msgs);
      memoriesRef.current = mems;
      setMemories(mems);
    } catch (e) {
      console.error('openChat error:', e);
    } finally {
      if (openSeqRef.current === seq) {
        setLoadingMessages(false);
      }
    }
  }, [setMessagesSynced]);

  const openChatById = useCallback(async (chatId: string): Promise<Chat | null> => {
    const existing = chats.find((c) => c.id === chatId);
    if (existing) {
      await openChat(existing);
      return existing;
    }

    const seq = ++openSeqRef.current;
    setLoadingMessages(true);
    try {
      const fetched = await getChatById(chatId);
      if (openSeqRef.current !== seq) return null;
      if (!fetched) {
        activeChatIdRef.current = null;
        setActiveChat(null);
        setMessagesSynced([]);
        return null;
      }
      activeChatIdRef.current = fetched.id;
      setActiveChat(fetched);
      setChats((prev) => (prev.some((c) => c.id === fetched.id) ? prev : [fetched, ...prev]));
      const [msgs, mems] = await Promise.all([getMessages(fetched.id), getMemories()]);
      if (openSeqRef.current !== seq) return null;
      setMessagesSynced(msgs);
      memoriesRef.current = mems;
      setMemories(mems);
      return fetched;
    } catch (e) {
      console.error('openChatById error:', e);
      return null;
    } finally {
      if (openSeqRef.current === seq) {
        setLoadingMessages(false);
      }
    }
  }, [chats, openChat, setMessagesSynced]);

  const startNewChat = useCallback(async (roleId?: string) => {
    const chat = await createChat(roleId);
    activeChatIdRef.current = chat.id;
    setChats((prev) => [chat, ...prev]);
    setActiveChat(chat);
    setMessagesSynced([]);
    return chat;
  }, [setMessagesSynced]);

  const removeChat = useCallback(async (id: string) => {
    await deleteChat(id);
    setChats((prev) => prev.filter((c) => c.id !== id));
    if (activeChatIdRef.current === id) {
      activeChatIdRef.current = null;
      setActiveChat(null);
      setMessagesSynced([]);
    }
  }, [setMessagesSynced]);

  const setActiveChatModel = useCallback(async (modelId: string) => {
    if (!activeChat) return;
    await updateChatModel(activeChat.id, modelId);
    const updated = { ...activeChat, model_id: modelId };
    setActiveChat(updated);
    setChats((prev) => prev.map((c) => (c.id === activeChat.id ? updated : c)));
  }, [activeChat]);

  const updateRoleInChats = useCallback((updatedRole: Role) => {
    setChats((prev) =>
      prev.map((c) => (c.role_id === updatedRole.id ? { ...c, role: updatedRole } : c))
    );
    setActiveChat((prev) =>
      prev && prev.role_id === updatedRole.id ? { ...prev, role: updatedRole } : prev
    );
  }, []);

  const detachRoleFromChats = useCallback((roleId: string) => {
    setChats((prev) =>
      prev.map((c) => (c.role_id === roleId ? { ...c, role_id: undefined, role: undefined } : c))
    );
    setActiveChat((prev) =>
      prev && prev.role_id === roleId ? { ...prev, role_id: undefined, role: undefined } : prev
    );
  }, []);

  const loadMemories = useCallback(async () => {
    try {
      setMemoriesError(null);
      const mems = await getMemories();
      memoriesRef.current = mems;
      setMemories(mems);
    } catch (e: any) {
      console.error('loadMemories error:', e);
      setMemoriesError(e?.message || 'Не удалось загрузить память');
    }
  }, []);

  const saveMemory = useCallback(async (content: string) => {
    const mem = await addMemory(content);
    setMemories((prev) => {
      const next = [mem, ...prev];
      memoriesRef.current = next;
      return next;
    });
  }, []);

  const removeMemory = useCallback(async (id: string) => {
    await deleteMemory(id);
    setMemories((prev) => {
      const next = prev.filter((m) => m.id !== id);
      memoriesRef.current = next;
      return next;
    });
  }, []);

  const appendTransientError = useCallback((chatId: string, text: string) => {
    if (activeChatIdRef.current !== chatId) return;
    const errMsg: Message = {
      id: `error_${Date.now()}`,
      chat_id: chatId,
      role: 'assistant',
      content: text,
      message_type: 'text',
      created_at: new Date().toISOString(),
    };
    setMessagesSynced((prev) => [...prev.filter((m) => m.id !== 'thinking'), errMsg]);
  }, [setMessagesSynced]);

  const _doSend = useCallback(async (
    content: string,
    chatSnapshot: Chat,
    existingMessages: Message[],
    modeSuffix?: string
  ) => {
    setSending(true);
    const model = chatSnapshot.model_id || 'google/gemini-3-flash-preview';
    const memoryTexts = memoriesRef.current.map((m) => m.content);

    try {
      const imagePrompt = detectImageRequest(content);
      if (imagePrompt) {
        const thinkingMsg: Message = {
          id: 'thinking',
          chat_id: chatSnapshot.id,
          role: 'assistant',
          content: '✨ Улучшаю промпт...',
          message_type: 'text',
          created_at: new Date().toISOString(),
        };
        if (activeChatIdRef.current === chatSnapshot.id) {
          setMessagesSynced((prev) => [...prev, thinkingMsg]);
        }

        const enhanced = await enhanceImagePrompt(imagePrompt);

        if (activeChatIdRef.current === chatSnapshot.id) {
          setMessagesSynced((prev) =>
            prev.map((m) => (m.id === 'thinking' ? { ...m, content: '🎨 Генерирую изображение...' } : m))
          );
        }

        const imgResult = await generateImage(enhanced, { purpose: 'chat' });

        if (imgResult.error || !imgResult.imageUrl) {
          appendTransientError(
            chatSnapshot.id,
            `Ошибка генерации: ${imgResult.error || 'Изображение не получено'}`
          );
          return;
        }

        const imgMsg = await saveMessage(chatSnapshot.id, 'assistant', imgResult.imageUrl, 'image');
        let textMsg: Message | null = null;
        if (imgResult.textContent) {
          textMsg = await saveMessage(chatSnapshot.id, 'assistant', imgResult.textContent, 'text');
        }

        if (activeChatIdRef.current === chatSnapshot.id) {
          setMessagesSynced((prev) => [
            ...prev.filter((m) => m.id !== 'thinking'),
            imgMsg,
            ...(textMsg ? [textMsg] : []),
          ]);
        }
        return;
      }

      const baseSystemPrompt = chatSnapshot.role?.system_prompt ??
        'You are a creative, helpful AI assistant. Respond in the same language the user writes in. Be engaging and expressive.';
      const systemPrompt = modeSuffix ? `${baseSystemPrompt}\n\n${modeSuffix}` : baseSystemPrompt;

      // Exclude transient UI bubbles and raw image URLs from text conversation history
      const historyMessages = existingMessages
        .filter((m) => !isTransientMessage(m) && m.message_type === 'text')
        .slice(-20)
        .map((m) => ({ role: m.role, content: m.content }));

      const thinkingMsg: Message = {
        id: 'thinking',
        chat_id: chatSnapshot.id,
        role: 'assistant',
        content: '...',
        message_type: 'text',
        created_at: new Date().toISOString(),
      };
      if (activeChatIdRef.current === chatSnapshot.id) {
        setMessagesSynced((prev) => [...prev, thinkingMsg]);
      }

      const avatarUrl = chatSnapshot.role?.avatar_url ?? null;
      const roleName = chatSnapshot.role?.name;
      const visualState = chatSnapshot.role?.visual_state ?? null;

      const result = await sendChatMessage(
        historyMessages,
        systemPrompt,
        model,
        memoryTexts,
        avatarUrl,
        roleName,
        visualState
      );

      if (result.error) {
        appendTransientError(chatSnapshot.id, `Ошибка: ${result.error}`);
        return;
      }

      const aiMsg = await saveMessage(chatSnapshot.id, 'assistant', result.content, 'text');
      if (activeChatIdRef.current === chatSnapshot.id) {
        setMessagesSynced((prev) => [...prev.filter((m) => m.id !== 'thinking'), aiMsg]);
      }
    } catch (e: any) {
      console.error('_doSend error:', e);
      appendTransientError(chatSnapshot.id, `Ошибка: ${e?.message || 'Не удалось получить ответ'}`);
    } finally {
      setSending(false);
    }
  }, [appendTransientError, setMessagesSynced]);

  const sendMessage = useCallback(async (content: string, modeSuffix?: string) => {
    if (!activeChat || sending) return;
    const chatSnapshot = activeChat;

    const userMsg = await saveMessage(chatSnapshot.id, 'user', content, 'text');
    const updatedMessages = [...messagesRef.current, userMsg];
    setMessagesSynced(updatedMessages);

    const isFirstUserMessage = updatedMessages.filter((m) => m.role === 'user').length === 1;
    const nowIso = new Date().toISOString();

    if (isFirstUserMessage) {
      const shortTitle = content.slice(0, 40) + (content.length > 40 ? '...' : '');
      updateChatTitle(chatSnapshot.id, shortTitle).catch(console.error);
      setChats((prevChats) =>
        prevChats.map((c) => (c.id === chatSnapshot.id ? { ...c, title: shortTitle, updated_at: nowIso } : c))
      );
      setActiveChat((prev) => (prev && prev.id === chatSnapshot.id ? { ...prev, title: shortTitle, updated_at: nowIso } : prev));
    } else {
      touchChat(chatSnapshot.id).catch(console.error);
      setChats((prevChats) =>
        prevChats.map((c) => (c.id === chatSnapshot.id ? { ...c, updated_at: nowIso } : c))
      );
    }

    await _doSend(content, chatSnapshot, updatedMessages, modeSuffix);
  }, [activeChat, sending, _doSend, setMessagesSynced]);

  const regenerateMessage = useCallback(async (messageId: string, modeSuffix?: string) => {
    if (!activeChat || sending) return;

    const current = messagesRef.current;
    const idx = current.findIndex((m) => m.id === messageId);
    if (idx < 0) return;

    let userContent = '';
    for (let i = idx - 1; i >= 0; i--) {
      if (current[i].role === 'user' && current[i].message_type === 'text') {
        userContent = current[i].content;
        break;
      }
    }
    if (!userContent) return;

    const targetMsg = current[idx];
    const trimmedMessages = current.slice(0, idx);

    // Delete persisted target message and subsequent messages from Supabase
    if (!isTransientMessage(targetMsg)) {
      await deleteMessagesFrom(activeChat.id, targetMsg.created_at);
    }

    setMessagesSynced(trimmedMessages);
    await _doSend(userContent, activeChat, trimmedMessages, modeSuffix);
  }, [activeChat, sending, _doSend, setMessagesSynced]);

  return (
    <ChatContext.Provider value={{
      chats, activeChat, messages, memories,
      loadingChats, loadingMessages, sending,
      chatsError, memoriesError,
      refreshChats, openChat, openChatById, startNewChat, removeChat,
      sendMessage, regenerateMessage, setActiveChatModel,
      updateRoleInChats, detachRoleFromChats,
      loadMemories, saveMemory, removeMemory,
    }}>
      {children}
    </ChatContext.Provider>
  );
}
