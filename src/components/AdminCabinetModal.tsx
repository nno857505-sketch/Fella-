import { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  FolderGit2,
  Lock,
  LogOut,
  Newspaper,
  Plus,
  Save,
  Trash2,
  Users,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  BellSlot,
  GroupScheduleItem,
  NewsItem,
  StaffMember,
} from '../data/lyceumData';

interface AdmissionRecord {
  id: string;
  fullName: string;
  phone: string;
  programTitle: string;
  educationBase: string;
  comment: string;
  status: 'Новая' | 'Приглашён' | 'Зачислен' | 'Архив';
  createdAt: string;
}

interface AdminCabinetModalProps {
  open: boolean;
  onClose: () => void;
  staffMembers: StaffMember[];
  newsItems: NewsItem[];
  bellSchedule: BellSlot[];
  groupSchedules: GroupScheduleItem[];
  defaultGithubRepo: string;
  onPortalUpdated: () => Promise<void>;
}

type AdminTab = 'admissions' | 'news' | 'staff' | 'schedule' | 'github';

export function AdminCabinetModal({
  open,
  onClose,
  staffMembers,
  newsItems,
  bellSchedule,
  groupSchedules,
  defaultGithubRepo,
  onPortalUpdated,
}: AdminCabinetModalProps) {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<{
    hasEnvPasscode: boolean;
    isClaimed: boolean;
    authenticated: boolean;
  }>({ hasEnvPasscode: false, isClaimed: false, authenticated: false });

  const [passwordInput, setPasswordInput] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('admissions');
  const [admissions, setAdmissions] = useState<AdmissionRecord[]>([]);
  const [draftNews, setDraftNews] = useState<NewsItem[]>(newsItems);
  const [selectedStaffId, setSelectedStaffId] = useState<string>(staffMembers[0]?.id ?? '');
  const [staffShortBio, setStaffShortBio] = useState('');
  const [staffFullBioText, setStaffFullBioText] = useState('');
  const [staffCaption, setStaffCaption] = useState('');
  const [staffPhotoUrl, setStaffPhotoUrl] = useState('');

  const [draftBells, setDraftBells] = useState<BellSlot[]>(bellSchedule);
  const [draftGroups, setDraftGroups] = useState<GroupScheduleItem[]>(groupSchedules);
  const [draftGithubRepo, setDraftGithubRepo] = useState<string>(defaultGithubRepo);

  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraftNews(newsItems);
  }, [newsItems]);

  useEffect(() => {
    setDraftBells(bellSchedule);
  }, [bellSchedule]);

  useEffect(() => {
    setDraftGroups(groupSchedules);
  }, [groupSchedules]);

  useEffect(() => {
    setDraftGithubRepo(defaultGithubRepo);
  }, [defaultGithubRepo]);

  useEffect(() => {
    const person = staffMembers.find((s) => s.id === selectedStaffId);
    if (person) {
      setStaffShortBio(person.shortBio);
      setStaffFullBioText(person.fullBiography.join('\n\n'));
      setStaffCaption(person.featuredCaption ?? '');
      setStaffPhotoUrl(person.photoUrl ?? '');
    }
  }, [selectedStaffId, staffMembers]);

  const checkStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/portal/admin/status', {
        headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : undefined,
      });
      if (res.ok) {
        const data = (await res.json()) as {
          hasEnvPasscode: boolean;
          isClaimed: boolean;
          authenticated: boolean;
        };
        setAuthStatus(data);
        if (!data.authenticated && adminToken) {
          setAdminToken(null);
        }
      }
    } catch {
      // ignore transient network check error
    }
  }, [adminToken]);

  const loadAdmissions = useCallback(async (token: string) => {
    try {
      const res = await fetch('/api/portal/admin/admissions', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setAdmissions((await res.json()) as AdmissionRecord[]);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (open) {
      checkStatus();
      if (adminToken) {
        loadAdmissions(adminToken);
      }
    }
  }, [open, adminToken, checkStatus, loadAdmissions]);

  if (!open) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);

    const endpoint = authStatus.isClaimed
      ? '/api/portal/admin/login'
      : '/api/portal/admin/claim';

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Не удалось выполнить вход.');
        return;
      }
      setAdminToken(data.token);
      setPasswordInput('');
      setAuthStatus((prev) => ({ ...prev, isClaimed: true, authenticated: true }));
      await loadAdmissions(data.token);
    } catch {
      setAuthError('Ошибка сети при входе.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    if (adminToken) {
      await fetch('/api/portal/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }
    setAdminToken(null);
    setAuthStatus((prev) => ({ ...prev, authenticated: false }));
    setSaveFeedback(null);
  };

  const handleAdmissionStatusChange = async (
    id: string,
    status: AdmissionRecord['status'],
  ) => {
    if (!adminToken) return;
    const res = await fetch(`/api/portal/admin/admissions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setAdmissions((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
      setSaveFeedback('Статус заявки обновлён.');
    }
  };

  const handleSaveNews = async () => {
    if (!adminToken) return;
    setSaving(true);
    setSaveFeedback(null);
    try {
      const res = await fetch('/api/portal/admin/news', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ items: draftNews }),
      });
      if (res.ok) {
        await onPortalUpdated();
        setSaveFeedback('Новости и объявления сохранены на портале.');
      } else {
        const err = (await res.json()) as { error?: string };
        setSaveFeedback(err.error || 'Ошибка сохранения новостей.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveStaff = async () => {
    if (!adminToken || !selectedStaffId) return;
    setSaving(true);
    setSaveFeedback(null);
    try {
      const paragraphs = staffFullBioText
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);

      const res = await fetch('/api/portal/admin/staff', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          staffId: selectedStaffId,
          shortBio: staffShortBio,
          fullBiography: paragraphs,
          featuredCaption: staffCaption,
          photoUrl: staffPhotoUrl,
        }),
      });
      if (res.ok) {
        await onPortalUpdated();
        setSaveFeedback('Профиль сотрудника и фото сохранены.');
      } else {
        const err = (await res.json()) as { error?: string };
        setSaveFeedback(err.error || 'Ошибка сохранения профиля.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSchedule = async () => {
    if (!adminToken) return;
    setSaving(true);
    setSaveFeedback(null);
    try {
      const res = await fetch('/api/portal/admin/schedule', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          bellSchedule: draftBells,
          groupSchedules: draftGroups,
        }),
      });
      if (res.ok) {
        await onPortalUpdated();
        setSaveFeedback('Расписание звонков и групп обновлено.');
      } else {
        const err = (await res.json()) as { error?: string };
        setSaveFeedback(err.error || 'Ошибка сохранения расписания.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGithubDefault = async () => {
    if (!adminToken) return;
    setSaving(true);
    setSaveFeedback(null);
    try {
      const res = await fetch('/api/portal/admin/github-default', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ repo: draftGithubRepo }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok) {
        await onPortalUpdated();
        setSaveFeedback('Репозиторий GitHub по умолчанию закреплён на портале.');
      } else {
        setSaveFeedback(data.error || 'Не удалось сохранить репозиторий по умолчанию.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-cabinet-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 md:p-8 shadow-2xl">
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-400">
              Управление порталом Лицея №28
            </p>
            <h3
              id="admin-cabinet-title"
              className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-slate-100"
            >
              Кабинет администратора
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {adminToken && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Выйти
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть кабинет администратора"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {!adminToken ? (
          <form onSubmit={handleAuthSubmit} className="mt-8 max-w-md mx-auto space-y-4 py-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-900 dark:bg-sky-700 text-white flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {authStatus.isClaimed
                    ? 'Вход в кабинет администратора'
                    : 'Первичная настройка пароля администратора'}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {authStatus.isClaimed
                    ? 'Введите пароль администратора для редактирования сайта и просмотра заявок.'
                    : 'Задайте пароль (от 6 символов), чтобы защитить кабинет администратора.'}
                </p>
              </div>
            </div>

            <input
              type="password"
              required
              minLength={6}
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder={authStatus.isClaimed ? 'Пароль администратора' : 'Придумайте пароль'}
              className="w-full px-4 py-3 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />

            {authError && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 rounded-xl bg-slate-900 dark:bg-sky-700 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-sky-600 cursor-pointer"
            >
              {authLoading
                ? 'Проверка...'
                : authStatus.isClaimed
                  ? 'Войти в кабинет'
                  : 'Установить пароль и войти'}
            </button>
          </form>
        ) : (
          <div className="mt-6 space-y-6">
            <div className="flex flex-wrap gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
              {(
                [
                  { id: 'admissions', label: `Заявки (${admissions.length})`, icon: UserCheck },
                  { id: 'news', label: 'Новости', icon: Newspaper },
                  { id: 'staff', label: 'Педагоги и фото', icon: Users },
                  { id: 'schedule', label: 'Расписание', icon: CalendarClock },
                  { id: 'github', label: 'GitHub сайта', icon: FolderGit2 },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setSaveFeedback(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {saveFeedback && (
              <div
                role="status"
                className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-xs text-sky-900 dark:text-sky-200"
              >
                {saveFeedback}
              </div>
            )}

            {activeTab === 'admissions' && (
              <div className="space-y-3">
                {admissions.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                    Новых онлайн-заявок от абитуриентов пока нет.
                  </p>
                ) : (
                  admissions.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                            {item.fullName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{item.phone}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.educationBase}</span>
                        </div>
                        <p className="text-xs font-medium text-sky-800 dark:text-sky-300">
                          {item.programTitle}
                        </p>
                        {item.comment && (
                          <p className="text-xs text-slate-600 dark:text-slate-400">
                            {item.comment}
                          </p>
                        )}
                      </div>
                      <select
                        value={item.status}
                        onChange={(e) =>
                          handleAdmissionStatusChange(
                            item.id,
                            e.target.value as AdmissionRecord['status'],
                          )
                        }
                        className="px-3 py-2 text-xs font-semibold rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 shrink-0"
                      >
                        <option value="Новая">Новая</option>
                        <option value="Приглашён">Приглашён</option>
                        <option value="Зачислен">Зачислен</option>
                        <option value="Архив">Архив</option>
                      </select>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'news' && (
              <div className="space-y-4">
                {draftNews.map((item, idx) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={item.category}
                        onChange={(e) =>
                          setDraftNews((prev) =>
                            prev.map((n, i) =>
                              i === idx ? { ...n, category: e.target.value } : n,
                            ),
                          )
                        }
                        placeholder="Рубрика"
                        className="px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                      />
                      <input
                        type="text"
                        value={item.dateLabel}
                        onChange={(e) =>
                          setDraftNews((prev) =>
                            prev.map((n, i) =>
                              i === idx ? { ...n, dateLabel: e.target.value } : n,
                            ),
                          )
                        }
                        placeholder="Дата / метка"
                        className="px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraftNews((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Удалить
                      </button>
                    </div>
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) =>
                        setDraftNews((prev) =>
                          prev.map((n, i) => (i === idx ? { ...n, title: e.target.value } : n)),
                        )
                      }
                      placeholder="Заголовок новости"
                      className="w-full px-3 py-2 text-sm font-semibold rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                    />
                    <textarea
                      rows={2}
                      value={item.body}
                      onChange={(e) =>
                        setDraftNews((prev) =>
                          prev.map((n, i) => (i === idx ? { ...n, body: e.target.value } : n)),
                        )
                      }
                      placeholder="Текст объявления"
                      className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                    />
                  </div>
                ))}

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setDraftNews((prev) => [
                        {
                          id: `news-${Date.now()}`,
                          category: 'Объявление',
                          dateLabel: new Date().toLocaleDateString('ru-RU'),
                          title: 'Новое объявление лицея',
                          body: 'Текст объявления для студентов и преподавателей.',
                        },
                        ...prev,
                      ])
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Добавить новость
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveNews}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Сохранить новости
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'staff' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                    Выберите директора, устата или преподавателя
                  </label>
                  <select
                    value={selectedStaffId}
                    onChange={(e) => setSelectedStaffId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  >
                    {staffMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                    Ссылка на фотографию (https://... или оставьте пустым для монограммы)
                  </label>
                  <input
                    type="url"
                    value={staffPhotoUrl}
                    onChange={(e) => setStaffPhotoUrl(e.target.value)}
                    placeholder="https://example.com/photo.jpg"
                    className="w-full px-3.5 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                    Подпись / статус (опционально)
                  </label>
                  <input
                    type="text"
                    value={staffCaption}
                    onChange={(e) => setStaffCaption(e.target.value)}
                    placeholder="Например: Красивая учительница и вдохновляющий наставник"
                    className="w-full px-3.5 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                    Краткое описание в карточке
                  </label>
                  <textarea
                    rows={2}
                    value={staffShortBio}
                    onChange={(e) => setStaffShortBio(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                    Полная биография (абзацы разделяются пустой строкой)
                  </label>
                  <textarea
                    rows={5}
                    value={staffFullBioText}
                    onChange={(e) => setStaffFullBioText(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleSaveStaff}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Сохранить биографию и фото
                </button>
              </div>
            )}

            {activeTab === 'schedule' && (
              <div className="space-y-6">
                <div className="space-y-2.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Звонки
                  </h4>
                  {draftBells.map((b, idx) => (
                    <div key={idx} className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={b.pair}
                        onChange={(e) =>
                          setDraftBells((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, pair: e.target.value } : x)),
                          )
                        }
                        className="px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                      />
                      <input
                        type="text"
                        value={b.time}
                        onChange={(e) =>
                          setDraftBells((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, time: e.target.value } : x)),
                          )
                        }
                        className="px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                      />
                      <input
                        type="text"
                        value={b.breakNote}
                        onChange={(e) =>
                          setDraftBells((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, breakNote: e.target.value } : x,
                            ),
                          )
                        }
                        className="px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-2.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Учебные группы
                  </h4>
                  {draftGroups.map((g, idx) => (
                    <div
                      key={g.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2"
                    >
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <input
                          type="text"
                          value={g.groupName}
                          onChange={(e) =>
                            setDraftGroups((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, groupName: e.target.value } : x,
                              ),
                            )
                          }
                          placeholder="Группа"
                          className="px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                        />
                        <input
                          type="text"
                          value={g.specialty}
                          onChange={(e) =>
                            setDraftGroups((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, specialty: e.target.value } : x,
                              ),
                            )
                          }
                          placeholder="Направление"
                          className="px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                        />
                        <input
                          type="text"
                          value={g.curator}
                          onChange={(e) =>
                            setDraftGroups((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, curator: e.target.value } : x,
                              ),
                            )
                          }
                          placeholder="Куратор"
                          className="px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                        />
                        <input
                          type="text"
                          value={g.room}
                          onChange={(e) =>
                            setDraftGroups((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, room: e.target.value } : x,
                              ),
                            )
                          }
                          placeholder="Кабинет"
                          className="px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                        />
                      </div>
                      <input
                        type="text"
                        value={g.mondayToFriday}
                        onChange={(e) =>
                          setDraftGroups((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, mondayToFriday: e.target.value } : x,
                            ),
                          )
                        }
                        placeholder="Предметы"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleSaveSchedule}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Сохранить расписание
                </button>
              </div>
            )}

            {activeTab === 'github' && (
              <div className="space-y-4">
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Укажите репозиторий GitHub по умолчанию (например,{' '}
                  <span className="font-mono-tabular">username/lyceum-28-portal</span>). Он будет
                  автоматически закреплён и загружен в разделе GitHub для всех посетителей портала.
                </p>
                <input
                  type="text"
                  value={draftGithubRepo}
                  onChange={(e) => setDraftGithubRepo(e.target.value)}
                  placeholder="username/lyceum-28-portal или ссылка https://github.com/..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
                <button
                  type="button"
                  onClick={handleSaveGithubDefault}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Закрепить репозиторий по умолчанию
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
