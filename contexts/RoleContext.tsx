// Powered by OnSpace.AI
import React, { createContext, useState, useEffect, useRef, ReactNode, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getRoles, createRole, updateRole, deleteRole, Role } from '@/services/dbService';
import { analyzeAgentAvatar } from '@/services/aiService';
import { deleteAvatarByUrl } from '@/services/storageService';

interface RoleContextType {
  roles: Role[];
  loading: boolean;
  error: string | null;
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
  const [error, setError] = useState<string | null>(null);

  // Track in-flight and attempted avatar URLs per role to avoid duplicate/infinite API loops
  const inFlightRef = useRef<Set<string>>(new Set());
  const attemptedRef = useRef<Map<string, string>>(new Map());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refreshRoles = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getRoles();
      if (mountedRef.current) {
        setRoles(data);
      }
    } catch (e: any) {
      console.error('refreshRoles error:', e);
      if (mountedRef.current) {
        setError(e?.message || 'Не удалось загрузить роли');
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    refreshRoles();
  }, [refreshRoles]);

  const addRole = useCallback(async (role: Omit<Role, 'id' | 'created_at'>) => {
    const newRole = await createRole(role);
    if (mountedRef.current) {
      setRoles((prev) => [newRole, ...prev]);
    }
    return newRole;
  }, []);

  const editRole = useCallback(async (id: string, updates: Partial<Role>) => {
    const updated = await updateRole(id, updates);
    if (updates.avatar_url !== undefined) {
      attemptedRef.current.delete(id);
    }
    if (mountedRef.current) {
      setRoles((prev) => prev.map((r) => (r.id === id ? updated : r)));
    }
    return updated;
  }, []);

  const removeRole = useCallback(async (id: string) => {
    const target = roles.find((r) => r.id === id);
    await deleteRole(id);
    attemptedRef.current.delete(id);
    inFlightRef.current.delete(id);
    if (mountedRef.current) {
      setRoles((prev) => prev.filter((r) => r.id !== id));
    }
    // Best-effort cleanup of avatar and cached wallpaper
    if (target?.avatar_url) {
      deleteAvatarByUrl(target.avatar_url).catch(() => {});
    }
    AsyncStorage.removeItem(`wallpaper_${id}`).catch(() => {});
  }, [roles]);

  // Analyze agent avatar image → generate visual state → persist to DB
  const analyzeRoleAvatar = useCallback(async (roleId: string) => {
    const role = roles.find((r) => r.id === roleId);
    const avatarUrl = role?.avatar_url;
    if (!role || !avatarUrl) return;
    if (inFlightRef.current.has(roleId)) return;

    inFlightRef.current.add(roleId);
    attemptedRef.current.set(roleId, avatarUrl);

    try {
      const description = await analyzeAgentAvatar(avatarUrl, role.name);
      if (!description || !mountedRef.current) return;
      const updated = await updateRole(roleId, { visual_state: description });
      if (mountedRef.current) {
        setRoles((prev) => prev.map((r) => (r.id === roleId ? updated : r)));
      }
    } catch (e) {
      console.error('analyzeRoleAvatar error:', e);
    } finally {
      inFlightRef.current.delete(roleId);
    }
  }, [roles]);

  // Auto-analyze roles that have avatar_url but no visual_state (once per avatar URL)
  useEffect(() => {
    const next = roles.find(
      (r) =>
        Boolean(r.avatar_url) &&
        !r.visual_state &&
        !inFlightRef.current.has(r.id) &&
        attemptedRef.current.get(r.id) !== r.avatar_url
    );
    if (!next) return;
    analyzeRoleAvatar(next.id);
  }, [roles, analyzeRoleAvatar]);

  return (
    <RoleContext.Provider
      value={{ roles, loading, error, refreshRoles, addRole, editRole, removeRole, analyzeRoleAvatar }}
    >
      {children}
    </RoleContext.Provider>
  );
}
