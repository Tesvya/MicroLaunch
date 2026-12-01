import { create } from 'zustand'
import { listMyTransactions, verifyTransaction } from '../../services/user/transactions.service'
export const useTransactionsStore = create((set, get) => ({
  transactions: [], isLoading: false,
  fetchTransactions: async () => { set({ isLoading: true }); const r = await listMyTransactions(); set({ transactions: r.data?.properties?.transactions || [], isLoading: false }); return r },
  verify: async (id) => { const r = await verifyTransaction(id); set({ transactions: get().transactions.map((t) => t._id === id ? { ...t, ...r.data.properties.transaction, applicationId: t.applicationId, incomeEntryId: t.incomeEntryId } : t) }); return r }
}))
