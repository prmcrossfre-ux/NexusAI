// Powered by OnSpace.AI
import React, { createContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { getRoles, createRole, updateRole, deleteRole, Role } from '@/services/dbService';

interface RoleContextType {
  roles: Role[];
  loading: boolean;
  refreshRoles: () => Promise<void>;
  addRole: (role: Omit<Role, 'id' | 'created_at'>) => Promise<Role>;
  editRole: (id: string, updates: Partial<Role>) => Promise<Role>;
  removeRole: (id: string) => Promise<void>;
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

  return (
    <RoleContext.Provider value={{ roles, loading, refreshRoles, addRole, editRole, removeRole }}>
      {children}
    </RoleContext.Provider>
  );
}
