import { create } from 'zustand'
import { getPlatformOverview, listUsers, setUserActiveStatus, verifyUserEmail } from '../../services/admin/admin.service'
export const useAdminStore = create((set, get) => ({
  overview: null, users: [], isLoading: false,
  fetchOverview: async () => { const r = await getPlatformOverview(); set({ overview: r.data?.properties || null }); return r },
  fetchUsers: async () => { set({ isLoading: true }); const r = await listUsers(); set({ users: r.data?.properties?.users || [], isLoading: false }); return r },
  toggleUserActive: async (id, isActive) => { const r = await setUserActiveStatus(id, isActive); set({ users: get().users.map((u) => u._id === id ? r.data.properties.user : u) }); return r },
  verifyEmail: async (id) => { const r = await verifyUserEmail(id); set({ users: get().users.map((u) => u._id === id ? r.data.properties.user : u) }); return r }
}))
