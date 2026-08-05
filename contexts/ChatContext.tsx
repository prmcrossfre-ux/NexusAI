// Powered by OnSpace.AI
import React, { createContext, useState, useCallback, useRef, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ASYNC_STORAGE_MODEL_KEY, DEFAULT_MODEL_ID } from '@/constants/models';
import {
  getChats, createChat, deleteChat, updateChatTitle, touchChat, updateChatModel,
  getMessages, saveMessage, getMemories, addMemory, deleteMemory,
  Chat, Message, Memory,
} from '@/services/dbService';
import { sendChatMessageStream, generateImage, detectImageRequest, enhanceImagePrompt } from '@/services/aiService';

export interface ChatContextType {
  chats: Chat[];
  activeChat: Chat | null;
  messages: Message[];
  memories: Memory[];
  loadingChats: boolean;
  loadingMessages: boolean;
  sending: boolean;
  refreshChats: () => Promise<void>;
  openChat: (chat: Chat) => Promise<void>;
  startNewChat: (roleId?: string) => Promise<Chat>;
  removeChat: (id: string) => Promise<void>;
  sendMessage: (content: string) => Promise<void>;
  regenerateMessage: (messageId: string) => Promise<void>;
  setActiveChatModel: (modelId: string) => Promise<void>;
  // Memories
  loadMemories: () => Promise<void>;
  saveMemory: (content: string) => Promise<void>;
  removeMemory: (id: string) => Promise<void>;
}

export const ChatContext = createContext<ChatContextType | undefined>(undefined);

export function ChatProvider({ children }: { children: ReactNode }) {
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChat, setActiveChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loadingChats, setLoadingChats] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const streamingMsgIdRef = useRef<string | null>(null);

  const refreshChats = useCallback(async () => {
    try {
      setLoadingChats(true);
      const data = await getChats();
      setChats(data);
    } catch (e) {
      console.error('refreshChats error:', e);
    } finally {
      setLoadingChats(false);
    }
  }, []);

  const openChat = useCallback(async (chat: Chat) => {
    setActiveChat(chat);
    setLoadingMessages(true);
    try {
      const [msgs, mems] = await Promise.all([getMessages(chat.id), getMemories()]);
      setMessages(msgs);
      setMemories(mems);
    } catch (e) {
      console.error('openChat error:', e);
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  const startNewChat = useCallback(async (roleId?: string) => {
    let modelId = DEFAULT_MODEL_ID;
    try {
      const stored = await AsyncStorage.getItem(ASYNC_STORAGE_MODEL_KEY);
      if (stored) modelId = stored;
    } catch {}
    const chat = await createChat(roleId, undefined, modelId);
    setChats((prev) => [chat, ...prev]);
    setActiveChat(chat);
    setMessages([]);
    return chat;
  }, []);

  const removeChat = useCallback(async (id: string) => {
    await deleteChat(id);
    setChats((prev) => prev.filter((c) => c.id !== id));
    if (activeChat?.id === id) {
      setActiveChat(null);
      setMessages([]);
    }
  }, [activeChat]);

  const setActiveChatModel = useCallback(async (modelId: string) => {
    if (!activeChat) return;
    await updateChatModel(activeChat.id, modelId);
    const updated = { ...activeChat, model_id: modelId };
    setActiveChat(updated);
    setChats((prev) => prev.map((c) => c.id === activeChat.id ? updated : c));
  }, [activeChat]);

  const loadMemories = useCallback(async () => {
    try {
      const mems = await getMemories();
      setMemories(mems);
    } catch (e) {
      console.error('loadMemories error:', e);
    }
  }, []);

  const saveMemory = useCallback(async (content: string) => {
    const mem = await addMemory(content);
    setMemories((prev) => [mem, ...prev]);
  }, []);

  const removeMemory = useCallback(async (id: string) => {
    await deleteMemory(id);
    setMemories((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const _doSend = useCallback(async (content: string, chatSnapshot: Chat, existingMessages: Message[]) => {
    setSending(true);
    const model = chatSnapshot.model_id || 'google/gemini-3-flash-preview';
    const memoryTexts = memories.map((m) => m.content);

    try {
      // Check if image generation requested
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
        setMessages((prev) => [...prev, thinkingMsg]);

        const enhanced = await enhanceImagePrompt(imagePrompt);

        setMessages((prev) =>
          prev.map((m) => m.id === 'thinking' ? { ...m, content: '🎨 Генерирую изображение...' } : m)
        );

        const imgResult = await generateImage(enhanced, { purpose: 'chat' });
        setMessages((prev) => prev.filter((m) => m.id !== 'thinking'));

        if (imgResult.error) {
          const errMsg = await saveMessage(chatSnapshot.id, 'assistant', `Ошибка генерации: ${imgResult.error}`, 'text');
          setMessages((prev) => [...prev, errMsg]);
        } else {
          const imgMsg = await saveMessage(chatSnapshot.id, 'assistant', imgResult.imageUrl, 'image');
          setMessages((prev) => [...prev, imgMsg]);
          if (imgResult.textContent) {
            const textMsg = await saveMessage(chatSnapshot.id, 'assistant', imgResult.textContent, 'text');
            setMessages((prev) => [...prev, textMsg]);
          }
        }
        return;
      }

      // Text chat — streaming
      const systemPrompt = chatSnapshot.role?.system_prompt ??
        'You are an uncensored, creative, helpful AI assistant. Respond in the same language the user writes in. Be engaging and expressive.';

      const historyMessages = existingMessages
        .filter((m) => m.id !== 'thinking' && !m.id.startsWith('streaming_'))
        .slice(-20)
        .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

      const avatarUrl = chatSnapshot.role?.avatar_url ?? null;
      const roleName = chatSnapshot.role?.name;
      const visualState = chatSnapshot.role?.visual_state ?? null;

      const streamId = `streaming_${Date.now()}`;
      streamingMsgIdRef.current = streamId;

      const streamingPlaceholder: Message = {
        id: streamId,
        chat_id: chatSnapshot.id,
        role: 'assistant',
        content: '',
        message_type: 'text',
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, streamingPlaceholder]);

      let streamedContent = '';
      let streamErrorMsg: string | null = null;

      await sendChatMessageStream(
        historyMessages,
        systemPrompt,
        (chunk) => {
          streamedContent += chunk;
          setMessages((prev) =>
            prev.map((m) => m.id === streamId ? { ...m, content: streamedContent } : m)
          );
        },
        () => {},
        (error) => { streamErrorMsg = error; },
        { model, memories: memoryTexts, avatarUrl, roleName, visualState }
      );

      streamingMsgIdRef.current = null;

      if (streamErrorMsg) {
        setMessages((prev) => prev.filter((m) => m.id !== streamId));
        const errMsg = await saveMessage(chatSnapshot.id, 'assistant', `Ошибка: ${streamErrorMsg}`, 'text');
        setMessages((prev) => [...prev, errMsg]);
      } else if (streamedContent) {
        const aiMsg = await saveMessage(chatSnapshot.id, 'assistant', streamedContent, 'text');
        setMessages((prev) => prev.map((m) => m.id === streamId ? aiMsg : m));
      } else {
        setMessages((prev) => prev.filter((m) => m.id !== streamId));
      }
    } catch (e: any) {
      console.error('_doSend error:', e);
      streamingMsgIdRef.current = null;
      setMessages((prev) => prev.filter((m) => m.id !== 'thinking' && !m.id.startsWith('streaming_')));
    } finally {
      setSending(false);
    }
  }, [memories]);

  const sendMessage = useCallback(async (content: string) => {
    if (!activeChat || sending) return;

    const userMsg = await saveMessage(activeChat.id, 'user', content, 'text');
    setMessages((prev) => {
      const updated = [...prev, userMsg];

      // Update chat title if first message
      if (updated.filter((m) => m.role === 'user').length === 1) {
        const shortTitle = content.slice(0, 40) + (content.length > 40 ? '...' : '');
        updateChatTitle(activeChat.id, shortTitle).catch(console.error);
        setChats((prevChats) =>
          prevChats.map((c) => c.id === activeChat.id ? { ...c, title: shortTitle } : c)
        );
      }

      touchChat(activeChat.id).catch(console.error);
      setChats((prevChats) =>
        prevChats.map((c) => c.id === activeChat.id ? { ...c, updated_at: new Date().toISOString() } : c)
      );

      return updated;
    });

    // Use current messages including the new user message
    const currentMessages = await getMessages(activeChat.id);
    await _doSend(content, activeChat, currentMessages);
  }, [activeChat, sending, _doSend]);

  const regenerateMessage = useCallback(async (messageId: string) => {
    if (!activeChat || sending) return;

    // Find the message and get all messages before it (from user)
    const idx = messages.findIndex((m) => m.id === messageId);
    if (idx < 0) return;

    // Find the last user message before this AI message
    let userContent = '';
    for (let i = idx - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        userContent = messages[i].content;
        break;
      }
    }
    if (!userContent) return;

    // Remove the AI message and everything after it
    const trimmedMessages = messages.slice(0, idx);
    setMessages(trimmedMessages);

    await _doSend(userContent, activeChat, trimmedMessages);
  }, [activeChat, sending, messages, _doSend]);

  return (
    <ChatContext.Provider value={{
      chats, activeChat, messages, memories,
      loadingChats, loadingMessages, sending,
      refreshChats, openChat, startNewChat, removeChat,
      sendMessage, regenerateMessage, setActiveChatModel,
      loadMemories, saveMemory, removeMemory,
    }}>
      {children}
    </ChatContext.Provider>
  );
}
