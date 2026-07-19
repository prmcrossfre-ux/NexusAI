// Powered by OnSpace.AI
import { useContext } from 'react';
import { ChatContext, ChatContextType } from '@/contexts/ChatContext';

export function useChats(): ChatContextType {
  const context = useContext(ChatContext);
  if (!context) throw new Error('useChats must be used within ChatProvider');
  return context;
}
