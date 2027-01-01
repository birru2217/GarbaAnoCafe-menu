import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ChevronDown,
  Edit2,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import apiClient from '../../api/client.js';
import { useApp } from '../../context/AppContext.jsx';
import { getTranslation } from '../../i18n/translations.js';

const FILTER_GROUPS = [
  { id: 'coffee_hot', label: 'Coffee & Hot Drinks' },
  { id: 'cold_drinks', label: 'Cold Drinks' },
  { id: 'breakfast_food', label: 'Breakfast & Food' },
  { id: 'pastries', label: 'Pastries & Desserts' },
];

const EMPTY_CATEGORY = {
  name: { en: '', om: '', am: '' },
  filterGroup: 'coffee_hot',
  sortOrder: 0,
  isVisible: true,
};

const EMPTY_ITEM = {
  categoryId: '',
  name: { en: '', om: '', am: '' },
  description: { en: '', om: '', am: '' },
  ingredientsText: { en: '', om: '', am: '' },
  addOns: [],
  macros: { kcal: '', protein: '', fat: '', carbs: '' },
  priceETB: '',
  prepTimeMinutes: 10,
  imageUrl: '',
  imagePublicId: '',
  isFasting: false,
  isPopular: false,
  isAvailable: true,
  isVisible: true,
  sortOrder: 0,
};

const getCategoryEmoji = (name = '') => {
  const n = name.toLowerCase();
  if (n.includes('coffee') || n.includes('hot')) return '☕';
  if (n.includes('pizza')) return '🍕';
  if (n.includes('pasta')) return '🍝';
  if (n.includes('chicken')) return '🍗';
  if (n.includes('dessert') || n.includes('bakery') || n.includes('cake')) return '🍰';
  if (n.includes('mojito') || n.includes('smoothie') || n.includes('cold')) return '🍹';
  if (n.includes('ethiopian') || n.includes('traditional')) return '🍲';
  if (n.includes('breakfast') || n.includes('international')) return '🍳';
  return '🍽️';
};

export default function AdminMenu({ onNotify }) {
  const { lang, t } = useApp();
  const tm = t?.adminMenu || getTranslation(lang).adminMenu || {};
  const queryClient = useQueryClient();
  const [activeMode, setActiveMode] = useState('items'); // 'items' | 'categories'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [openCategories, setOpenCategories] = useState({});
  const [catForm, setCatForm] = useState(null); // null or { mode: 'create'|'edit', id?, data }
  const [itemForm, setItemForm] = useState(null); // null or { mode: 'create'|'edit', id?, data }
  const [deleteConfirm, setDeleteConfirm] = useState(null); // null or { type: 'item'|'category', id, name }
  const [formLangTab, setFormLangTab] = useState('en');
  const [uploading, setUploading] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  const { data: catData } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => (await apiClient.get('/api/admin/categories')).data,
  });

  const { data: itemData, isLoading: itemsLoading } = useQuery({
    queryKey: ['admin-items'],
    queryFn: async () => (await apiClient.get('/api/admin/items')).data,
  });

  const categories = catData?.categories || [];
  const items = itemData?.items || [];

  const invalidateMenu = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
    queryClient.invalidateQueries({ queryKey: ['admin-items'] });
    queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
    queryClient.invalidateQueries({ queryKey: ['public-menu'] });
  };

  /* ---- Category Mutations ---- */
  const saveCategoryMutation = useMutation({
    mutationFn: async ({ mode, id, data }) => {
      if (mode === 'edit') {
        return (await apiClient.put(`/api/admin/categories/${id}`, data)).data;
      }
      return (await apiClient.post('/api/admin/categories', data)).data;
    },
    onSuccess: () => {
      invalidateMenu();
      setCatForm(null);
      setErrorBanner('');
      onNotify?.(tm.savedCat || 'Category saved');
    },
    onError: (err) => {
      setErrorBanner(err.response?.data?.message || tm.saveCatError || 'Failed to save category.');
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id) =>
      (await apiClient.delete(`/api/admin/categories/${id}`)).data,
    onSuccess: () => {
      invalidateMenu();
      setErrorBanner('');
      onNotify?.(tm.deletedCat || 'Category deleted');
    },
    onError: (err) => {
      setErrorBanner(err.response?.data?.message || tm.deleteCatError || 'Failed to delete category.');
    },
  });

  /* ---- Item Mutations ---- */
  const saveItemMutation = useMutation({
    mutationFn: async ({ mode, id, data }) => {
      if (mode === 'edit') {
        return (await apiClient.put(`/api/admin/items/${id}`, data)).data;
      }
      return (await apiClient.post('/api/admin/items', data)).data;
    },
    onSuccess: () => {
      invalidateMenu();
      setItemForm(null);
      setErrorBanner('');
      onNotify?.(tm.savedItem || 'Menu item saved');
    },
    onError: (err) => {
      setErrorBanner(err.response?.data?.message || tm.saveItemError || 'Failed to save menu item.');
    },
  });

  const toggleItemMutation = useMutation({
    mutationFn: async ({ id, field }) =>
      (await apiClient.patch(`/api/admin/items/${id}/toggle`, { field })).data,
    onSuccess: (res, vars) => {
      invalidateMenu();
      const itemName = res?.item?.name?.[lang] || res?.item?.name?.en || 'Item';
      if (vars.field === 'isAvailable') {
        onNotify?.(
          res?.item?.isAvailable
            ? `${itemName} ${tm.markedInStock || 'marked In Stock'}`
            : `${itemName} ${tm.markedOutOfStock || 'marked Out of Stock'}`
        );
      } else {
        onNotify?.(
          res?.item?.isVisible
            ? `${itemName} ${tm.markedVisible || 'is now Visible'}`
            : `${itemName} ${tm.markedHidden || 'Hidden from Menu'}`
        );
      }
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: async (id) =>
      (await apiClient.delete(`/api/admin/items/${id}`)).data,
    onSuccess: () => {
      invalidateMenu();
      setErrorBanner('');
      onNotify?.(tm.deletedItem || 'Menu item deleted');
    },
    onError: (err) => {
      setErrorBanner(err.response?.data?.message || tm.deleteItemError || 'Failed to delete menu item.');
    },
  });

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErrorBanner('');

    try {
      const formData = new FormData();
      formData.append('image', file);
      const { data } = await apiClient.post('/api/admin/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setItemForm((prev) => ({
        ...prev,
        data: {
          ...prev.data,
          imageUrl: data.imageUrl,
          imagePublicId: data.imagePublicId || '',
        },
      }));
    } catch (err) {
      setErrorBanner(
        err.response?.data?.message ||
          tm.uploadError ||
          'Upload failed. You can paste a direct Image URL instead.'
      );
    } finally {
      setUploading(false);
    }
  };

  const openCreateItem = (preselectedCategoryId) => {
    setFormLangTab('en');
    const fallbackCategoryId =
      selectedCategoryId !== 'all' ? selectedCategoryId : categories[0]?._id || '';
    const resolvedCategoryId =
      preselectedCategoryId && preselectedCategoryId !== 'uncategorized'
        ? preselectedCategoryId
        : fallbackCategoryId;
    setItemForm({
      mode: 'create',
      data: {
        ...EMPTY_ITEM,
        categoryId: resolvedCategoryId,
      },
    });
  };

  const openEditItem = (item) => {
    setFormLangTab('en');
    setItemForm({
      mode: 'edit',
      id: item._id,
      data: {
        categoryId: item.categoryId?._id || item.categoryId || '',
        name: { en: item.name?.en || '', om: item.name?.om || '', am: item.name?.am || '' },
        description: {
          en: item.description?.en || '',
          om: item.description?.om || '',
          am: item.description?.am || '',
        },
        ingredientsText: {
          en: (item.ingredients?.en || []).join(', '),
          om: (item.ingredients?.om || []).join(', '),
          am: (item.ingredients?.am || []).join(', '),
        },
        addOns: (item.addOns || []).map((a) => ({
          name: { en: a.name?.en || '', om: a.name?.om || '', am: a.name?.am || '' },
          priceETB: a.priceETB,
        })),
        macros: {
          kcal: item.macros?.kcal ?? '',
          protein: item.macros?.protein ?? '',
          fat: item.macros?.fat ?? '',
          carbs: item.macros?.carbs ?? '',
        },
        priceETB: item.priceETB,
        prepTimeMinutes: item.prepTimeMinutes || 10,
        imageUrl: item.imageUrl || '',
        imagePublicId: item.imagePublicId || '',
        isFasting: Boolean(item.isFasting),
        isPopular: Boolean(item.isPopular),
        isAvailable: item.isAvailable !== false,
        isVisible: item.isVisible !== false,
        sortOrder: item.sortOrder || 0,
      },
    });
  };

  const handleSaveItem = (e) => {
    e.preventDefault();
    const d = itemForm.data;
    const fallbackName =
      d.name.en.trim() || d.name.om.trim() || d.name.am.trim();
    if (!fallbackName) {
      setErrorBanner(tm.dishNameRequired || 'Please enter a dish name in at least one language.');
      return;
    }

    const resolvedName = {
      en: d.name.en.trim() || fallbackName,
      om: d.name.om.trim() || fallbackName,
      am: d.name.am.trim() || fallbackName,
    };

    const parseList = (str) =>
      String(str || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    const hasAnyMacro =
      d.macros.kcal !== '' ||
      d.macros.protein !== '' ||
      d.macros.fat !== '' ||
      d.macros.carbs !== '';

    const payload = {
      categoryId: d.categoryId,
      name: resolvedName,
      description: d.description,
      ingredients: {
        en: parseList(d.ingredientsText.en),
        om: parseList(d.ingredientsText.om),
        am: parseList(d.ingredientsText.am),
      },
      addOns: d.addOns.map((a) => ({
        name: a.name,
        priceETB: Number(a.priceETB || 0),
      })),
      ...(hasAnyMacro
        ? {
            macros: {
              ...(d.macros.kcal !== '' ? { kcal: Number(d.macros.kcal) } : {}),
              ...(d.macros.protein !== '' ? { protein: Number(d.macros.protein) } : {}),
              ...(d.macros.fat !== '' ? { fat: Number(d.macros.fat) } : {}),
              ...(d.macros.carbs !== '' ? { carbs: Number(d.macros.carbs) } : {}),
            },
          }
        : {}),
      priceETB: Number(d.priceETB),
      prepTimeMinutes: Number(d.prepTimeMinutes || 10),
      imageUrl: d.imageUrl,
      imagePublicId: d.imagePublicId,
      isFasting: d.isFasting,
      isPopular: d.isPopular,
      isAvailable: d.isAvailable,
      isVisible: d.isVisible,
      sortOrder: Number(d.sortOrder || 0),
    };

    saveItemMutation.mutate({
      mode: itemForm.mode,
      id: itemForm.id,
      data: payload,
    });
  };

  const itemCountByCategory = useMemo(() => {
    const map = {};
    for (const item of items) {
      const cid = String(item.categoryId?._id || item.categoryId || '');
      if (cid) map[cid] = (map[cid] || 0) + 1;
    }
    return map;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const cid = String(item.categoryId?._id || item.categoryId || '');
      if (selectedCategoryId !== 'all' && cid !== selectedCategoryId) {
        return false;
      }
      if (!q) return true;
      const searchable = [
        item.name?.en,
        item.name?.om,
        item.name?.am,
        ...(item.ingredients?.en || []),
        ...(item.ingredients?.om || []),
        ...(item.ingredients?.am || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return searchable.includes(q);
    });
  }, [items, searchQuery, selectedCategoryId]);

  const isFiltering = Boolean(searchQuery.trim()) || selectedCategoryId !== 'all';

  const groupedCategories = useMemo(() => {
    const itemsByCat = {};
    for (const item of filteredItems) {
      const cid = String(item.categoryId?._id || item.categoryId || 'uncategorized');
      if (!itemsByCat[cid]) itemsByCat[cid] = [];
      itemsByCat[cid].push(item);
    }

    const groups = [];
    const seenIds = new Set();

    for (const cat of categories) {
      const cid = String(cat._id);
      seenIds.add(cid);
      const catItems = itemsByCat[cid] || [];
      if (selectedCategoryId !== 'all' && selectedCategoryId !== cid) continue;
      if (searchQuery.trim() && catItems.length === 0) continue;
      groups.push({
        id: cid,
        title: cat.name?.[lang] || cat.name?.en || 'Category',
        emoji: getCategoryEmoji(cat.name?.en),
        items: catItems,
      });
    }

    // Fallback for any items whose category isn't in categories list
    for (const [cid, catItems] of Object.entries(itemsByCat)) {
      if (!seenIds.has(cid) && catItems.length > 0) {
        groups.push({
          id: cid,
          title: tm.otherItems || 'Other Items',
          emoji: '🍽️',
          items: catItems,
        });
      }
    }

    return groups;
  }, [categories, filteredItems, lang, searchQuery, selectedCategoryId]);

  const toggleCategoryAccordion = (catId) => {
    setOpenCategories((prev) => ({
      ...prev,
      [catId]: !prev[catId],
    }));
  };

  return (
    <div className="space-y-4">
      {errorBanner && (
        <div className="flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-300">
          <span>{errorBanner}</span>
          <button type="button" onClick={() => setErrorBanner('')}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Dual-Mode Switcher Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-2xl border border-[#D4AF37]/30 bg-white/85 p-1 dark:bg-[#16100B]/90">
          <button
            type="button"
            onClick={() => setActiveMode('items')}
            className={`whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition sm:px-3 sm:text-xs ${
              activeMode === 'items'
                ? 'bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] text-[#12100E] shadow-sm'
                : 'text-[#4A3525] hover:text-[#1A120B] dark:text-[#DBC4A1] dark:hover:text-[#FAF8F5]'
            }`}
          >
            🍔 {tm.title || 'Menu Items'} ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveMode('categories')}
            className={`whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition sm:px-3 sm:text-xs ${
              activeMode === 'categories'
                ? 'bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] text-[#12100E] shadow-sm'
                : 'text-[#4A3525] hover:text-[#1A120B] dark:text-[#DBC4A1] dark:hover:text-[#FAF8F5]'
            }`}
          >
            📁 {tm.category || 'Categories'} ({categories.length})
          </button>
        </div>

        {activeMode === 'items' ? (
          <button
            type="button"
            onClick={() => openCreateItem()}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] px-3.5 py-2 text-xs font-extrabold text-[#12100E] shadow-[0_4px_14px_rgba(212,175,55,0.3)] transition active:scale-95"
          >
            <Plus className="h-4 w-4" />
            {tm.addItem || 'Add Item'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() =>
              setCatForm({ mode: 'create', data: { ...EMPTY_CATEGORY } })
            }
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] px-3.5 py-2 text-xs font-extrabold text-[#12100E] shadow-[0_4px_14px_rgba(212,175,55,0.3)] transition active:scale-95"
          >
            <Plus className="h-4 w-4" />
            {tm.addCategory || 'Add Category'}
          </button>
        )}
      </div>

      {/* ==================== ITEMS MODE ==================== */}
      {activeMode === 'items' ? (
        <section className="space-y-3">
          {/* Live Search & Category Filter Bar */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 rounded-xl border border-[#D4AF37]/35 bg-white px-3 py-2 focus-within:border-[#D4AF37] dark:bg-[#120D08]">
              <Search className="h-4 w-4 shrink-0 text-[#8C6818] dark:text-[#D4AF37]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tm.searchPlaceholder || 'Search items or ingredients (EN, OM, AM)...'}
                className="w-full bg-transparent text-xs text-[#1A120B] placeholder-[#9E8B75] outline-none dark:text-[#FAF8F5] sm:text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-[#5C4530] hover:text-[#1A120B] dark:text-[#9E8B75] dark:hover:text-[#FAF8F5]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedCategoryId('all')}
                className={`shrink-0 rounded-full px-3 py-1 text-xs transition ${
                  selectedCategoryId === 'all'
                    ? 'bg-gradient-to-r from-[#D4AF37] to-[#B38F28] font-bold text-[#12100E]'
                    : 'border border-[#D4AF37]/30 bg-white/80 font-semibold text-[#4A3525] dark:bg-[#1C140E]/85 dark:text-[#DBC4A1]'
                }`}
              >
                {tm.all || 'All'}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat._id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat._id)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs transition ${
                    selectedCategoryId === cat._id
                      ? 'bg-gradient-to-r from-[#D4AF37] to-[#B38F28] font-bold text-[#12100E]'
                      : 'border border-[#D4AF37]/30 bg-white/80 font-semibold text-[#4A3525] dark:bg-[#1C140E]/85 dark:text-[#DBC4A1]'
                  }`}
                >
                  {cat.name?.[lang] || cat.name?.en}
                </button>
              ))}
            </div>
          </div>

          {itemsLoading ? (
            <div className="py-10 text-center text-sm text-[#5C4530] dark:text-[#CDB085]">
              {tm.loading || 'Loading items...'}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-[#D4AF37]/30 bg-white/95 p-8 text-center text-xs text-[#5C4530] shadow-md dark:bg-[#1A140E]/85 dark:text-[#CDB085]">
              {tm.empty || 'No matching menu items found.'}
            </div>
          ) : (
            <div className="space-y-3">
              {groupedCategories.map((group) => {
                const isExpanded = isFiltering || Boolean(openCategories[group.id]);
                return (
                  <div key={group.id}>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => toggleCategoryAccordion(group.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleCategoryAccordion(group.id);
                        }
                      }}
                      aria-expanded={isExpanded}
                      className="mb-2 flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border border-[#D4AF37]/35 bg-white/95 p-3.5 text-left shadow-sm transition-all hover:bg-[#FAF5EB] dark:bg-[#201710] dark:hover:bg-[#281C13]"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span className="shrink-0 text-base">{group.emoji}</span>
                        <span className="truncate font-serif text-sm font-semibold text-[#1A120B] dark:text-[#FAF8F5]">
                          {group.title}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="min-w-[54px] whitespace-nowrap rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/15 px-2 py-0.5 text-center text-[11px] font-medium text-[#8C6818] dark:text-[#E6C665]">
                          {group.items.length}{' '}
                          {group.items.length === 1
                            ? tm.itemSingular || 'item'
                            : tm.itemsPlural || 'items'}
                        </span>
                        {group.id !== 'uncategorized' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openCreateItem(group.id);
                            }}
                            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] px-2.5 py-1 text-[11px] font-extrabold text-[#12100E] shadow-sm transition active:scale-95"
                          >
                            <Plus className="h-3 w-3" />
                            {tm.addShort || '+ Add'}
                          </button>
                        )}
                        <ChevronDown
                          className={`h-5 w-5 shrink-0 text-[#D4AF37] transition-transform duration-200 ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="space-y-2.5 pl-0.5">
                        {group.items.length === 0 ? (
                          <div className="mb-3 rounded-2xl border border-[#D4AF37]/20 bg-white/85 p-4 text-center text-xs text-[#5C4530] dark:bg-[#16100B]/70 dark:text-[#9E8B75]">
                            {tm.noItemsInCategory || 'No items in this category yet.'}
                          </div>
                        ) : (
                          group.items.map((item) => {
                            const localizedName =
                              item.name?.[lang] || item.name?.en || 'Untitled';
                            const isToggling =
                              toggleItemMutation.isPending &&
                              toggleItemMutation.variables?.id === item._id;

                            return (
                              <div
                                key={item._id}
                                role="button"
                                tabIndex={0}
                                onClick={() => openEditItem(item)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    openEditItem(item);
                                  }
                                }}
                                className={`mb-3 cursor-pointer rounded-2xl border border-[#D4AF37]/35 bg-[#FFFFFF] p-3 text-[#1A120B] shadow-md transition hover:border-[#D4AF37]/55 active:scale-[0.995] dark:border-[#D4AF37]/35 dark:bg-[#19130D] dark:text-[#FAF8F5] dark:shadow-[0_8px_25px_rgba(0,0,0,0.7)] ${
                                  !item.isAvailable ? 'opacity-65 grayscale-[30%]' : ''
                                }`}
                              >
                                {/* Top Row: Thumbnail + Full-Width Dish Name + Price */}
                                <div className="flex items-center gap-3">
                                  {item.imageUrl ? (
                                    <img
                                      src={item.imageUrl}
                                      alt={localizedName}
                                      className="h-[52px] w-[52px] shrink-0 rounded-xl border border-[#D4AF37]/30 object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/15 text-xs font-bold text-[#8C6818] dark:text-[#F3DC8A]">
                                      GC
                                    </div>
                                  )}
                                  <div className="min-w-0 flex-1 space-y-1">
                                    <p className="line-clamp-2 font-serif text-sm font-bold leading-snug text-[#1A120B] dark:text-[#FAF8F5]">
                                      {localizedName}
                                    </p>
                                    <p className="whitespace-nowrap text-xs font-black text-[#B38515] dark:text-[#FDE68A]">
                                      {item.priceETB} ETB
                                    </p>
                                  </div>
                                </div>

                                {/* Bottom Compact Action Strip */}
                                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#D4AF37]/15 pt-2.5">
                                  <button
                                    type="button"
                                    disabled={isToggling}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleItemMutation.mutate({
                                        id: item._id,
                                        field: 'isAvailable',
                                      });
                                    }}
                                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition active:scale-95 disabled:opacity-60 ${
                                      item.isAvailable
                                        ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-800 dark:border-emerald-500/60 dark:bg-emerald-950/80 dark:text-emerald-300 dark:shadow-[0_0_8px_rgba(16,185,129,0.2)]'
                                        : 'border-rose-500/45 bg-rose-500/15 text-rose-800 dark:border-rose-500/60 dark:bg-rose-950/80 dark:text-rose-300 dark:shadow-[0_0_8px_rgba(244,63,94,0.2)]'
                                    }`}
                                  >
                                    <span>{item.isAvailable ? '🟢' : '🔴'}</span>
                                    <span className="whitespace-nowrap">
                                      {item.isAvailable
                                        ? tm.inStock || 'In Stock'
                                        : tm.outOfStock || 'Out of Stock'}
                                    </span>
                                  </button>

                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      aria-label={`Edit ${localizedName}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openEditItem(item);
                                      }}
                                      className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#D4AF37]/40 bg-[#FAF5EB] px-2.5 py-1 text-[11px] font-semibold text-[#8C6818] transition hover:bg-[#F3E9D2] active:scale-95 dark:bg-[#261D14] dark:text-[#FDE68A] dark:hover:bg-[#33261A]"
                                    >
                                      <Edit2 className="h-3 w-3" />
                                      <span>{tm.edit || 'Edit'}</span>
                                    </button>

                                    <button
                                      type="button"
                                      aria-label={`Delete ${localizedName}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setDeleteConfirm({
                                          type: 'item',
                                          id: item._id,
                                          name: localizedName,
                                        });
                                      }}
                                      className="flex items-center justify-center rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-rose-600 transition hover:bg-rose-500/20 active:scale-95 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-900/70"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        /* ==================== CATEGORIES MODE ==================== */
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => {
            const count = itemCountByCategory[String(cat._id)] || 0;
            return (
              <div
                key={cat._id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[#D4AF37]/35 bg-[#FFFFFF] p-3.5 text-[#1A120B] shadow-md dark:border-[#D4AF37]/35 dark:bg-[#19130D] dark:text-[#FAF8F5] dark:shadow-[0_8px_25px_rgba(0,0,0,0.7)]"
              >
                <div className="min-w-0 flex-1 pr-2">
                  <p className="truncate font-serif text-sm font-bold text-[#1A120B] dark:text-[#FAF8F5]">
                    {cat.name?.[lang] || cat.name?.en}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-[#5C4530] dark:text-[#C5A880]">
                    {cat.name?.om} · {cat.name?.am}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="min-w-[66px] whitespace-nowrap rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/15 px-2 py-0.5 text-center text-[10px] font-bold text-[#8C6818] dark:text-[#F3DC8A]">
                    {count} {count === 1 ? tm.itemSingular || 'item' : tm.itemsPlural || 'items'}
                  </span>
                  <button
                    type="button"
                    aria-label={`Edit ${cat.name?.en}`}
                    onClick={() =>
                      setCatForm({
                        mode: 'edit',
                        id: cat._id,
                        data: {
                          name: { ...cat.name },
                          filterGroup: cat.filterGroup,
                          sortOrder: cat.sortOrder || 0,
                          isVisible: cat.isVisible !== false,
                        },
                      })
                    }
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#8C6818] transition hover:bg-[#D4AF37]/25 active:scale-95 dark:text-[#FDE68A]"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${cat.name?.en}`}
                    onClick={() =>
                      setDeleteConfirm({
                        type: 'category',
                        id: cat._id,
                        name: cat.name?.[lang] || cat.name?.en || 'Category',
                      })
                    }
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-rose-500/35 bg-rose-500/10 text-rose-600 transition hover:bg-rose-500/20 active:scale-95 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* ==================== CATEGORY MODAL ==================== */}
      {catForm &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/80 p-0 backdrop-blur-md sm:items-center sm:p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveCategoryMutation.mutate(catForm);
              }}
              className="flex max-h-[92dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-t-3xl border border-[#D4AF37]/40 bg-[#16100B] text-[#FAF8F5] shadow-2xl sm:rounded-3xl"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-[#D4AF37]/20 px-4 py-3.5">
                <h3 className="font-serif text-lg font-bold">
                  {catForm.mode === 'edit'
                    ? tm.catModalEdit || 'Edit Category'
                    : tm.catModalCreate || 'New Category'}
                </h3>
                <button
                  type="button"
                  onClick={() => setCatForm(null)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4AF37]/25 bg-[#201710] text-[#CDB085] hover:text-[#FAF8F5]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto p-4">
                {['en', 'om', 'am'].map((langCode) => (
                  <div key={langCode}>
                    <label className="block text-xs font-bold uppercase opacity-70">
                      {langCode === 'en'
                        ? tm.nameEn || 'Name (EN)'
                        : langCode === 'om'
                        ? tm.nameOm || 'Name (OM)'
                        : tm.nameAm || 'Name (AM)'}
                    </label>
                    <input
                      type="text"
                      required
                      value={catForm.data.name[langCode]}
                      onChange={(e) =>
                        setCatForm((prev) => ({
                          ...prev,
                          data: {
                            ...prev.data,
                            name: { ...prev.data.name, [langCode]: e.target.value },
                          },
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-[#120D08] px-3 py-2 text-sm text-[#FAF8F5] placeholder-[#9E8B75]"
                    />
                  </div>
                ))}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase opacity-70">
                      {tm.filterGroup || 'Filter Group'}
                    </label>
                    <select
                      value={catForm.data.filterGroup}
                      onChange={(e) =>
                        setCatForm((prev) => ({
                          ...prev,
                          data: { ...prev.data, filterGroup: e.target.value },
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-[#120D08] px-3 py-2 text-sm text-[#FAF8F5] placeholder-[#9E8B75]"
                    >
                      {FILTER_GROUPS.map((fg) => (
                        <option key={fg.id} value={fg.id}>
                          {t?.filters?.[fg.id] || fg.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase opacity-70">
                      {tm.sortOrder || 'Sort Order'}
                    </label>
                    <input
                      type="number"
                      value={catForm.data.sortOrder}
                      onChange={(e) =>
                        setCatForm((prev) => ({
                          ...prev,
                          data: { ...prev.data, sortOrder: Number(e.target.value) },
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-[#120D08] px-3 py-2 text-sm text-[#FAF8F5] placeholder-[#9E8B75]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2.5 border-t border-[#D4AF37]/20 bg-[#140E0A] p-3.5">
                <button
                  type="button"
                  onClick={() => setCatForm(null)}
                  className="flex-1 rounded-2xl border border-[#D4AF37]/30 bg-[#201710] py-3 text-sm font-bold text-[#CDB085] transition hover:text-[#FAF8F5] active:scale-[0.99]"
                >
                  {tm.cancel || 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saveCategoryMutation.isPending}
                  className="flex flex-[2] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] py-3 text-sm font-extrabold text-[#12100E] shadow-[0_4px_14px_rgba(212,175,55,0.3)] transition active:scale-[0.99] disabled:opacity-70"
                >
                  {saveCategoryMutation.isPending && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {saveCategoryMutation.isPending
                    ? tm.saving || 'Saving...'
                    : tm.saveCategory || 'Save Category'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* ==================== MENU ITEM MODAL ==================== */}
      {itemForm &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/80 p-0 backdrop-blur-md sm:items-center sm:p-4">
            <form
              onSubmit={handleSaveItem}
              className="flex max-h-[92dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-t-3xl border border-[#D4AF37]/40 bg-[#16100B] text-[#FAF8F5] shadow-2xl sm:rounded-3xl"
            >
              {/* Sticky Header */}
              <div className="flex shrink-0 items-center justify-between border-b border-[#D4AF37]/20 px-4 py-3.5">
                <h3 className="font-serif text-lg font-bold">
                  {itemForm.mode === 'edit'
                    ? tm.itemModalEdit || 'Edit Menu Item'
                    : tm.itemModalCreate || 'Add Menu Item'}
                </h3>
                <button
                  type="button"
                  onClick={() => setItemForm(null)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4AF37]/25 bg-[#201710] text-[#CDB085] hover:text-[#FAF8F5]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 space-y-4 overflow-y-auto p-4">
                {/* Section 1: Photo Showcase & 1-Tap Upload */}
                <div className="space-y-2.5 rounded-2xl border border-[#D4AF37]/25 bg-[#120D08]/70 p-3">
                  <div className="flex items-center gap-3">
                    {itemForm.data.imageUrl ? (
                      <div className="relative h-20 w-20 shrink-0">
                        <img
                          src={itemForm.data.imageUrl}
                          alt="Dish preview"
                          className="h-20 w-20 rounded-2xl border border-[#D4AF37]/40 object-cover"
                        />
                        <button
                          type="button"
                          aria-label="Clear image"
                          onClick={() =>
                            setItemForm((prev) => ({
                              ...prev,
                              data: { ...prev.data, imageUrl: '', imagePublicId: '' },
                            }))
                          }
                          className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-white shadow"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-dashed border-[#D4AF37]/35 bg-[#1A140E] text-center text-[11px] font-semibold text-[#9E8B75]">
                        {tm.noPhoto || 'No Photo'}
                      </div>
                    )}

                    <div className="flex flex-1 flex-col gap-2">
                      <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] px-3 py-2 text-xs font-extrabold text-[#12100E] shadow-sm transition active:scale-95">
                        {uploading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Upload className="h-4 w-4" />
                        )}
                        <span>
                          {uploading
                            ? tm.uploading || 'Uploading...'
                            : tm.changeUploadPhoto || '📷 Change / Upload Photo'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          className="hidden"
                        />
                      </label>
                      <input
                        type="url"
                        value={itemForm.data.imageUrl}
                        onChange={(e) =>
                          setItemForm((prev) => ({
                            ...prev,
                            data: { ...prev.data, imageUrl: e.target.value },
                          }))
                        }
                        placeholder={tm.pasteImageUrl || 'Or paste image URL (https://...)'}
                        className="w-full rounded-xl border border-[#D4AF37]/30 bg-[#16100B] px-3 py-1.5 text-xs text-[#FAF8F5] placeholder-[#9E8B75] outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>
                </div>

                {/* Section 2: Quick Essentials */}
                <div className="space-y-3 rounded-2xl border border-[#D4AF37]/25 bg-[#120D08]/70 p-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#CDB085]">
                      {tm.category || 'Category'}
                    </label>
                    <select
                      required
                      value={itemForm.data.categoryId}
                      onChange={(e) =>
                        setItemForm((prev) => ({
                          ...prev,
                          data: { ...prev.data, categoryId: e.target.value },
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-[#16100B] px-3 py-2 text-sm text-[#FAF8F5] outline-none focus:border-[#D4AF37]"
                    >
                      {categories.map((cat) => (
                        <option key={cat._id} value={cat._id}>
                          {cat.name?.[lang] || cat.name?.en}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#CDB085]">
                        {tm.priceETB || 'Price (ETB)'} *
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        value={itemForm.data.priceETB}
                        onChange={(e) =>
                          setItemForm((prev) => ({
                            ...prev,
                            data: { ...prev.data, priceETB: e.target.value },
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-[#16100B] px-3 py-2 text-sm text-[#FAF8F5] outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#CDB085]">
                        {tm.prepMinutes || 'Prep Time (min)'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={itemForm.data.prepTimeMinutes}
                        onChange={(e) =>
                          setItemForm((prev) => ({
                            ...prev,
                            data: { ...prev.data, prepTimeMinutes: e.target.value },
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-[#16100B] px-3 py-2 text-sm text-[#FAF8F5] outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>

                  {/* Quick Pill Toggles */}
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    {[
                      { key: 'isFasting', label: `🌱 ${tm.fasting || 'Fasting'}` },
                      { key: 'isPopular', label: `⭐ ${tm.popular || 'Popular'}` },
                      { key: 'isAvailable', label: `🟢 ${tm.inStock || 'In Stock'}` },
                      { key: 'isVisible', label: `👁️ ${tm.visible || 'Visible'}` },
                    ].map((flag) => {
                      const active = Boolean(itemForm.data[flag.key]);
                      return (
                        <button
                          key={flag.key}
                          type="button"
                          onClick={() =>
                            setItemForm((prev) => ({
                              ...prev,
                              data: { ...prev.data, [flag.key]: !active },
                            }))
                          }
                          className={`rounded-full border px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
                            active
                              ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-[#FDE68A]'
                              : 'border-[#D4AF37]/20 bg-[#16100B] text-[#9E8B75]'
                          }`}
                        >
                          {flag.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Section 3: Symmetrical 3-Column Language Tabs + Name & Description */}
                <div className="space-y-3 rounded-2xl border border-[#D4AF37]/25 bg-[#120D08]/70 p-3">
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { code: 'en', label: 'EN' },
                      { code: 'om', label: 'OM' },
                      { code: 'am', label: 'አማ' },
                    ].map((tab) => (
                      <button
                        key={tab.code}
                        type="button"
                        onClick={() => setFormLangTab(tab.code)}
                        className={`rounded-xl py-2 text-center text-xs font-extrabold transition ${
                          formLangTab === tab.code
                            ? 'bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] text-[#12100E] shadow-sm'
                            : 'border border-[#D4AF37]/25 bg-[#16100B] text-[#CDB085]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#CDB085]">
                      {formLangTab === 'en'
                        ? tm.nameEn || 'Dish Name (EN)'
                        : formLangTab === 'om'
                        ? tm.nameOm || 'Dish Name (OM)'
                        : tm.nameAm || 'Dish Name (AM)'}{' '}
                      *
                    </label>
                    <input
                      type="text"
                      value={itemForm.data.name[formLangTab]}
                      onChange={(e) =>
                        setItemForm((prev) => ({
                          ...prev,
                          data: {
                            ...prev.data,
                            name: { ...prev.data.name, [formLangTab]: e.target.value },
                          },
                        }))
                      }
                      placeholder={tm.dishNamePlaceholder || 'e.g. Jebena Buna'}
                      className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-[#16100B] px-3 py-2 text-sm text-[#FAF8F5] placeholder-[#9E8B75] outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#CDB085]">
                      {formLangTab === 'en'
                        ? tm.descEn || 'Description (EN)'
                        : formLangTab === 'om'
                        ? tm.descOm || 'Description (OM)'
                        : tm.descAm || 'Description (AM)'}
                    </label>
                    <textarea
                      rows={3}
                      value={itemForm.data.description[formLangTab]}
                      onChange={(e) =>
                        setItemForm((prev) => ({
                          ...prev,
                          data: {
                            ...prev.data,
                            description: {
                              ...prev.data.description,
                              [formLangTab]: e.target.value,
                            },
                          },
                        }))
                      }
                      placeholder={tm.descPlaceholder || 'Short appetizing description...'}
                      className="mt-1 w-full resize-none rounded-xl border border-[#D4AF37]/35 bg-[#16100B] px-3 py-2 text-sm text-[#FAF8F5] placeholder-[#9E8B75] outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>

                {/* Section 4: Collapsible Ingredients, Add-Ons & Macros Accordion */}
                <details className="group rounded-2xl border border-[#D4AF37]/25 bg-[#120D08]/70">
                  <summary className="flex cursor-pointer list-none items-center justify-between px-3.5 py-3 text-xs font-bold text-[#F3DC8A]">
                    <span>{tm.advancedSection || '⚙️ Ingredients, Add-Ons & Nutrition (Optional)'}</span>
                    <ChevronDown className="h-4 w-4 text-[#D4AF37] transition-transform group-open:rotate-180" />
                  </summary>

                  <div className="space-y-4 border-t border-[#D4AF37]/15 p-3.5">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#CDB085]">
                        {tm.ingredientsLabel || 'Ingredients'} ({formLangTab.toUpperCase()})
                      </label>
                      <input
                        type="text"
                        value={itemForm.data.ingredientsText[formLangTab]}
                        onChange={(e) =>
                          setItemForm((prev) => ({
                            ...prev,
                            data: {
                              ...prev.data,
                              ingredientsText: {
                                ...prev.data.ingredientsText,
                                [formLangTab]: e.target.value,
                              },
                            },
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-[#16100B] px-3 py-2 text-xs text-[#FAF8F5] placeholder-[#9E8B75]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#CDB085]">
                        Optional Macros
                      </label>
                      <div className="mt-1 grid grid-cols-4 gap-2">
                        {['kcal', 'protein', 'fat', 'carbs'].map((m) => (
                          <input
                            key={m}
                            type="number"
                            min="0"
                            placeholder={m.toUpperCase()}
                            value={itemForm.data.macros[m]}
                            onChange={(e) =>
                              setItemForm((prev) => ({
                                ...prev,
                                data: {
                                  ...prev.data,
                                  macros: { ...prev.data.macros, [m]: e.target.value },
                                },
                              }))
                            }
                            className="rounded-xl border border-[#D4AF37]/35 bg-[#16100B] px-2.5 py-1.5 text-xs text-[#FAF8F5] placeholder-[#9E8B75]"
                          />
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-[#CDB085]">
                          Optional Add-Ons
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setItemForm((prev) => ({
                              ...prev,
                              data: {
                                ...prev.data,
                                addOns: [
                                  ...prev.data.addOns,
                                  { name: { en: '', om: '', am: '' }, priceETB: 0 },
                                ],
                              },
                            }))
                          }
                          className="text-xs font-bold text-[#F3DC8A] hover:underline"
                        >
                          + Add Option
                        </button>
                      </div>

                      {itemForm.data.addOns.map((addon, idx) => (
                        <div
                          key={idx}
                          className="grid grid-cols-1 gap-2 rounded-xl border border-[#D4AF37]/20 p-2.5"
                        >
                          <div className="grid grid-cols-3 gap-1.5">
                            <input
                              type="text"
                              required
                              placeholder="Name (EN)"
                              value={addon.name.en}
                              onChange={(e) =>
                                setItemForm((prev) => {
                                  const next = [...prev.data.addOns];
                                  next[idx] = {
                                    ...next[idx],
                                    name: { ...next[idx].name, en: e.target.value },
                                  };
                                  return { ...prev, data: { ...prev.data, addOns: next } };
                                })
                              }
                              className="rounded-lg border border-[#D4AF37]/35 bg-[#16100B] px-2 py-1 text-xs text-[#FAF8F5] placeholder-[#9E8B75]"
                            />
                            <input
                              type="text"
                              required
                              placeholder="Name (OM)"
                              value={addon.name.om}
                              onChange={(e) =>
                                setItemForm((prev) => {
                                  const next = [...prev.data.addOns];
                                  next[idx] = {
                                    ...next[idx],
                                    name: { ...next[idx].name, om: e.target.value },
                                  };
                                  return { ...prev, data: { ...prev.data, addOns: next } };
                                })
                              }
                              className="rounded-lg border border-[#D4AF37]/35 bg-[#16100B] px-2 py-1 text-xs text-[#FAF8F5] placeholder-[#9E8B75]"
                            />
                            <input
                              type="text"
                              required
                              placeholder="Name (AM)"
                              value={addon.name.am}
                              onChange={(e) =>
                                setItemForm((prev) => {
                                  const next = [...prev.data.addOns];
                                  next[idx] = {
                                    ...next[idx],
                                    name: { ...next[idx].name, am: e.target.value },
                                  };
                                  return { ...prev, data: { ...prev.data, addOns: next } };
                                })
                              }
                              className="rounded-lg border border-[#D4AF37]/35 bg-[#16100B] px-2 py-1 text-xs text-[#FAF8F5] placeholder-[#9E8B75]"
                            />
                          </div>
                          <div className="flex gap-1.5">
                            <input
                              type="number"
                              min="0"
                              required
                              placeholder="ETB"
                              value={addon.priceETB}
                              onChange={(e) =>
                                setItemForm((prev) => {
                                  const next = [...prev.data.addOns];
                                  next[idx] = { ...next[idx], priceETB: e.target.value };
                                  return { ...prev, data: { ...prev.data, addOns: next } };
                                })
                              }
                              className="w-full rounded-lg border border-[#D4AF37]/35 bg-[#16100B] px-2 py-1 text-xs text-[#FAF8F5] placeholder-[#9E8B75]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setItemForm((prev) => ({
                                  ...prev,
                                  data: {
                                    ...prev.data,
                                    addOns: prev.data.addOns.filter((_, i) => i !== idx),
                                  },
                                }))
                              }
                              className="rounded-lg px-2 text-rose-400 hover:bg-rose-500/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </details>
              </div>

              {/* Sticky Footer */}
              <div className="flex shrink-0 items-center gap-2.5 border-t border-[#D4AF37]/20 bg-[#140E0A] p-3.5">
                <button
                  type="button"
                  onClick={() => setItemForm(null)}
                  className="flex-1 rounded-2xl border border-[#D4AF37]/30 bg-[#201710] py-3 text-sm font-bold text-[#CDB085] transition hover:text-[#FAF8F5] active:scale-[0.99]"
                >
                  {tm.cancel || 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saveItemMutation.isPending}
                  className="flex flex-[2] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] py-3 text-sm font-extrabold text-[#12100E] shadow-[0_4px_16px_rgba(212,175,55,0.35)] transition active:scale-[0.99] disabled:opacity-70"
                >
                  {saveItemMutation.isPending && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {saveItemMutation.isPending
                    ? tm.saving || 'Saving...'
                    : tm.saveChanges || 'Save Changes'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* ==================== DELETE CONFIRMATION MODAL ==================== */}
      {deleteConfirm &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/80 p-0 backdrop-blur-md sm:items-center sm:p-4">
            <div className="w-full max-w-[430px] space-y-4 rounded-t-3xl border border-[#D4AF37]/40 bg-[#16100B] p-5 text-[#FAF8F5] shadow-2xl sm:rounded-3xl">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-rose-500/40 bg-rose-950/60 text-rose-400">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-serif text-base font-bold text-[#FAF8F5]">
                    {deleteConfirm.type === 'category'
                      ? tm.deleteCategoryTitle || 'Delete Category'
                      : tm.deleteItemTitle || 'Delete Menu Item'}
                  </h3>
                  <p className="mt-0.5 truncate text-xs font-bold text-[#F3DC8A]">
                    {deleteConfirm.name}
                  </p>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[#CDB085]">
                {tm.deleteConfirmQuestion || 'Are you sure you want to delete this?'}
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={
                    deleteItemMutation.isPending || deleteCategoryMutation.isPending
                  }
                  onClick={() => setDeleteConfirm(null)}
                  className="rounded-xl border border-[#D4AF37]/30 bg-[#201710] px-4 py-2.5 text-xs font-bold text-[#CDB085] transition hover:text-[#FAF8F5] active:scale-95"
                >
                  {tm.cancel || 'Cancel'}
                </button>
                <button
                  type="button"
                  disabled={
                    deleteItemMutation.isPending || deleteCategoryMutation.isPending
                  }
                  onClick={() => {
                    const target = deleteConfirm;
                    if (target.type === 'category') {
                      deleteCategoryMutation.mutate(target.id, {
                        onSettled: () => setDeleteConfirm(null),
                      });
                    } else {
                      deleteItemMutation.mutate(target.id, {
                        onSettled: () => setDeleteConfirm(null),
                      });
                    }
                  }}
                  className="flex items-center gap-1.5 rounded-xl border border-rose-500/60 bg-gradient-to-r from-rose-600 to-rose-700 px-4 py-2.5 text-xs font-extrabold text-white shadow-[0_4px_14px_rgba(225,29,72,0.35)] transition hover:from-rose-500 hover:to-rose-600 active:scale-95 disabled:opacity-70"
                >
                  {(deleteItemMutation.isPending ||
                    deleteCategoryMutation.isPending) && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  {tm.yesDelete || 'Yes, Delete'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
