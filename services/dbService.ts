// Powered by OnSpace.AI
import { getSupabaseClient } from '@/template/core';

export interface Role {
  id: string;
  name: string;
  description?: string;
  system_prompt: string;
  avatar_emoji: string;
  accent_color: string;
  avatar_url?: string | null;
  visual_state?: string | null; // AI-analyzed visual description of the avatar
  created_at: string;
}

export interface Chat {
  id: string;
  role_id?: string;
  title: string;
  model_id?: string;
  created_at: string;
  updated_at: string;
  role?: Role;
}

export interface Memory {
  id: string;
  content: string;
  created_at: string;
}

export interface Message {
  id: string;
  chat_id: string;
  role: 'user' | 'assistant';
  content: string;
  message_type: 'text' | 'image';
  created_at: string;
}

const supabase = getSupabaseClient();

// ---- Roles ----

export async function getRoles(): Promise<Role[]> {
  const { data, error } = await supabase
    .from('roles')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function createRole(role: Omit<Role, 'id' | 'created_at'>): Promise<Role> {
  const { data, error } = await supabase
    .from('roles')
    .insert(role)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateRole(id: string, updates: Partial<Role>): Promise<Role> {
  const { data, error } = await supabase
    .from('roles')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteRole(id: string): Promise<void> {
  const { error } = await supabase.from('roles').delete().eq('id', id);
  if (error) throw error;
}

// ---- Chats ----

export async function getChats(): Promise<Chat[]> {
  const { data, error } = await supabase
    .from('chats')
    .select('*, role:roles(*)')
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function createChat(roleId?: string, title?: string, modelId?: string): Promise<Chat> {
  const { data, error } = await supabase
    .from('chats')
    .insert({
      role_id: roleId ?? null,
      title: title ?? 'Новый чат',
      model_id: modelId ?? 'google/gemini-3-flash-preview',
    })
    .select('*, role:roles(*)')
    .single();
  if (error) throw error;
  return data;
}

export async function updateChatModel(id: string, modelId: string): Promise<void> {
  const { error } = await supabase.from('chats').update({ model_id: modelId }).eq('id', id);
  if (error) throw error;
}

export async function updateChatTitle(id: string, title: string): Promise<void> {
  const { error } = await supabase
    .from('chats')
    .update({ title, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

export async function touchChat(id: string): Promise<void> {
  const { error } = await supabase
    .from('chats')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteChat(id: string): Promise<void> {
  const { error } = await supabase.from('chats').delete().eq('id', id);
  if (error) throw error;
}

// ---- Memories ----

export async function getMemories(): Promise<Memory[]> {
  const { data, error } = await supabase
    .from('memories')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function addMemory(content: string): Promise<Memory> {
  const { data, error } = await supabase
    .from('memories')
    .insert({ content })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteMemory(id: string): Promise<void> {
  const { error } = await supabase.from('memories').delete().eq('id', id);
  if (error) throw error;
}

// ---- Messages ----

export async function getMessages(chatId: string): Promise<Message[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('chat_id', chatId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function saveMessage(
  chatId: string,
  role: 'user' | 'assistant',
  content: string,
  messageType: 'text' | 'image' = 'text'
): Promise<Message> {
  const { data, error } = await supabase
    .from('messages')
    .insert({ chat_id: chatId, role, content, message_type: messageType })
    .select()
    .single();
  if (error) throw error;
  return data;
}
