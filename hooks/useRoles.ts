// Powered by OnSpace.AI
import { useContext } from 'react';
import { RoleContext } from '@/contexts/RoleContext';

export function useRoles() {
  const context = useContext(RoleContext);
  if (!context) throw new Error('useRoles must be used within RoleProvider');
  return context;
}
