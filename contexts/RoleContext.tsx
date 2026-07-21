// Powered by OnSpace.AI
import React, { createContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { getRoles, createRole, updateRole, deleteRole, Role } from '@/services/dbService';
import { analyzeAgentAvatar } from '@/services/aiService';

interface RoleContextType {
  roles: Role[];
  loading: boolean;
  refreshRoles: () => Promise<void>;
  addRole: (role: Omit<Role, 'id' | 'created_at'>) => Promise<Role>;
  editRole: (id: string, updates: Partial<Role>) => Promise<Role>;
  removeRole: (id: string) => Promise<void>;
  analyzeRoleAvatar: (roleId: string) => Promise<void>;
}

export const RoleContext = createContext<RoleContextType | undefined>(undefined);

export function RoleProvider({ children }: { children: ReactNode }) {
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshRoles = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getRoles();
      setRoles(data);
    } catch (e) {
      console.error('refreshRoles error:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshRoles();
  }, [refreshRoles]);

  const addRole = useCallback(async (role: Omit<Role, 'id' | 'created_at'>) => {
    const newRole = await createRole(role);
    setRoles((prev) => [newRole, ...prev]);
    return newRole;
  }, []);

  const editRole = useCallback(async (id: string, updates: Partial<Role>) => {
    const updated = await updateRole(id, updates);
    setRoles((prev) => prev.map((r) => (r.id === id ? updated : r)));
    return updated;
  }, []);

  const removeRole = useCallback(async (id: string) => {
    await deleteRole(id);
    setRoles((prev) => prev.filter((r) => r.id !== id));
  }, []);

  // Analyze agent avatar image → generate visual state → persist to DB
  const analyzeRoleAvatar = useCallback(async (roleId: string) => {
    const role = roles.find((r) => r.id === roleId);
    if (!role?.avatar_url) return;

    try {
      const description = await analyzeAgentAvatar(role.avatar_url, role.name);
      if (!description) return;
      const updated = await updateRole(roleId, { visual_state: description });
      setRoles((prev) => prev.map((r) => (r.id === roleId ? updated : r)));
    } catch (e) {
      console.error('analyzeRoleAvatar error:', e);
    }
  }, [roles]);

  // Auto-analyze roles that have avatar_url but no visual_state
  useEffect(() => {
    const unanalyzed = roles.filter((r) => r.avatar_url && !r.visual_state);
    if (unanalyzed.length === 0) return;
    // Analyze one at a time to avoid overwhelming the API
    const first = unanalyzed[0];
    analyzeRoleAvatar(first.id);
  }, [roles]);

  return (
    <RoleContext.Provider value={{ roles, loading, refreshRoles, addRole, editRole, removeRole, analyzeRoleAvatar }}>
      {children}
    </RoleContext.Provider>
  );
}
