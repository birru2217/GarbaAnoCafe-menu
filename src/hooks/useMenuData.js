import { useQuery } from '@tanstack/react-query';
import apiClient from '../api/client.js';

const MENU_SNAPSHOT_KEY = 'garba_menu_snapshot';

function readMenuSnapshot() {
  try {
    const raw = localStorage.getItem(MENU_SNAPSHOT_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.items) && Array.isArray(parsed.categories)) {
      return parsed;
    }
  } catch {
    // Ignore storage/parse errors
  }
  return undefined;
}

function writeMenuSnapshot(data) {
  try {
    if (data && Array.isArray(data.items) && Array.isArray(data.categories)) {
      localStorage.setItem(MENU_SNAPSHOT_KEY, JSON.stringify(data));
    }
  } catch {
    // Ignore quota/storage errors
  }
}

export function useMenuData() {
  return useQuery({
    queryKey: ['public-menu'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/menu');
      writeMenuSnapshot(data);
      return data;
    },
    initialData: readMenuSnapshot,
    initialDataUpdatedAt: 0,
    staleTime: 30 * 1000,
  });
}
