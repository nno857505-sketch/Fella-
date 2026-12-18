import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUp,
  ArrowUpRight,
  Lock,
  MapPin,
  Menu,
  Moon,
  Phone,
  Sun,
  X,
} from 'lucide-react';
import { AdminCabinetModal } from './components/AdminCabinetModal';
import { GitHubIntegrationSection } from './components/GitHubIntegrationSection';
import { LyceumHistorySection } from './components/LyceumHistorySection';
import { LyceumMapSection } from './components/LyceumMapSection';
import { ScheduleAndAdmissionsSection } from './components/ScheduleAndAdmissionsSection';
import { StaffDirectorySection } from './components/StaffDirectorySection';
import {
  BELL_SCHEDULE,
  CAMPUS_ZONES,
  GROUP_SCHEDULES,
  LYCEUM_INFO,
  NEWS_ITEMS,
  PROGRAMS,
  STAFF_MEMBERS,
  type BellSlot,
  type GroupScheduleItem,
  type NewsItem,
  type StaffMember,
} from './data/lyceumData';

interface PortalStatePayload {
  defaultGithubRepo: string;
  news: NewsItem[] | null;
  staffOverrides: Record<
    string,
    {
      shortBio?: string;
      fullBiography?: string[];
      featuredCaption?: string;
      photoUrl?: string;
    }
  >;
  bellSchedule: BellSlot[] | null;
  groupSchedules: GroupScheduleItem[] | null;
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('lyceum28-theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [focusedZoneId, setFocusedZoneId] = useState<string | null>(null);
  const [showBackTop, setShowBackTop] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);

  const [portalState, setPortalState] = useState<PortalStatePayload>({
    defaultGithubRepo: 'begzatboom-svg/My--first-',
    news: null,
    staffOverrides: {},
    bellSchedule: null,
    groupSchedules: null,
  });

  const loadPortalState = useCallback(async () => {
    try {
      const res = await fetch('/api/portal/state');
      if (res.ok) {
        const data = (await res.json()) as PortalStatePayload;
        setPortalState(data);
      }
    } catch {
      // fallback to bundled defaults
    }
  }, []);

  useEffect(() => {
    loadPortalState();
  }, [loadPortalState]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('lyceum28-theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 480);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const mergedStaff: StaffMember[] = useMemo(
    () =>
      STAFF_MEMBERS.map((member) => {
        const ov = portalState.staffOverrides?.[member.id];
        if (!ov) return member;
        return {
          ...member,
          shortBio: ov.shortBio || member.shortBio,
          fullBiography:
            ov.fullBiography && ov.fullBiography.length > 0
              ? ov.fullBiography
              : member.fullBiography,
          featuredCaption:
            ov.featuredCaption !== undefined ? ov.featuredCaption : member.featuredCaption,
          photoUrl: ov.photoUrl || member.photoUrl,
        };
      }),
    [portalState.staffOverrides],
  );

  const activeNews = portalState.news ?? NEWS_ITEMS;
  const activeBellSchedule = portalState.bellSchedule ?? BELL_SCHEDULE;
  const activeGroupSchedules = portalState.groupSchedules ?? GROUP_SCHEDULES;

  const handleLocateOnMap = (zoneId: string) => {
    setFocusedZoneId(zoneId);
    const el = document.getElementById('map');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar Contract: 3 zones (Wordmark — 5 nav links — 1 primary CTA) */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0B121E]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="mx-auto max-w-6xl px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#home"
            className="font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            {LYCEUM_INFO.shortName}
          </a>

          <nav
            aria-label="Основная навигация"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a
              href="#history"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              История
            </a>
            <a
              href="#staff"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Коллектив
            </a>
            <a
              href="#schedule-admissions"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Расписание
            </a>
            <a
              href="#map"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Карта
            </a>
            <a
              href="#github"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              GitHub
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href="#apply"
              className="hidden md:inline-flex items-center px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-sky-700 text-white hover:bg-slate-800 dark:hover:bg-sky-600 transition-colors whitespace-nowrap shrink-0"
            >
              Поступить
            </a>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Закрыть меню' : 'Открыть меню'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B121E] px-6 py-4 flex flex-col gap-3 text-sm font-medium">
            {[
              { href: '#about', label: 'О лицее' },
              { href: '#history', label: 'История' },
              { href: '#staff', label: 'Коллектив' },
              { href: '#schedule-admissions', label: 'Расписание и поступление' },
              { href: '#map', label: 'Карта' },
              { href: '#github', label: 'GitHub' },
              { href: '#contacts', label: 'Контакты' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 text-slate-700 dark:text-slate-200 hover:text-sky-700 dark:hover:text-sky-400"
              >
                {item.label}
              </a>
            ))}
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section
          id="home"
          className="relative overflow-hidden bg-[#0F2442] text-white py-18 md:py-24"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-28 -top-36 h-[440px] w-[440px] rounded-full border border-white/15"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-20 h-[300px] w-[300px] rounded-full border border-white/10"
          />

          <div className="relative mx-auto max-w-6xl px-6">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <p className="text-xs font-medium tracking-wider uppercase text-sky-200">
                {LYCEUM_INFO.shortLocation} · Профессиональное образование
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAdminOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/20 bg-white/5 text-xs font-medium text-sky-100 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Кабинет администратора</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDarkMode((prev) => !prev)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-white/20 bg-white/5 text-xs font-medium text-sky-100 hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Переключить тему оформления"
                >
                  {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  <span>{darkMode ? 'Светлая' : 'Тёмная'}</span>
                </button>
              </div>
            </div>

            <div className="max-w-3xl">
              <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-semibold leading-[1.12] tracking-tight text-balance">
                {LYCEUM_INFO.fullName}
              </h1>
              <p className="mt-5 text-base sm:text-lg leading-relaxed text-sky-100/90 max-w-2xl">
                Официальный информационный портал учебного заведения в селе Беловодское: история
                лицея, директор, устаты-наставники и преподаватели, расписание, онлайн-поступление,
                интерактивная карта и интеграция с GitHub.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <a
                  href="#apply"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-[#0F2442] text-sm font-semibold hover:bg-sky-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Подать заявку онлайн</span>
                  <ArrowUpRight className="w-4 h-4" />
                </a>
                <a
                  href="#map"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/30 bg-white/5 text-white text-sm font-semibold hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                >
                  <MapPin className="w-4 h-4" />
                  <span>Карта лицея</span>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Institutional Metrics Strip */}
        <section
          aria-label="Ключевые показатели лицея"
          className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800"
        >
          <div className="mx-auto max-w-6xl px-6 py-8 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="font-mono-tabular text-2xl font-semibold text-slate-900 dark:text-white">
                №28
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Профессиональный лицей КР
              </p>
            </div>
            <div>
              <p className="font-mono-tabular text-2xl font-semibold text-slate-900 dark:text-white">
                {mergedStaff.length}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Руководителей, устатов и педагогов в каталоге
              </p>
            </div>
            <div>
              <p className="font-mono-tabular text-2xl font-semibold text-slate-900 dark:text-white">
                {CAMPUS_ZONES.length}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Зон на интерактивной схеме кампуса
              </p>
            </div>
            <div>
              <p className="font-mono-tabular text-2xl font-semibold text-slate-900 dark:text-white">
                Беловодское
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Чуйская область, Московский район
              </p>
            </div>
          </div>
        </section>

        {/* About & Programs */}
        <section id="about" className="py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start mb-14">
              <div className="lg:col-span-5">
                <p className="text-xs font-semibold tracking-widest uppercase text-sky-700 dark:text-sky-400">
                  Об учебном заведении
                </p>
                <h2 className="mt-2 text-3xl md:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
                  Профессия, практика и наставничество
                </h2>
              </div>
              <div className="lg:col-span-7 space-y-4 text-sm md:text-base leading-relaxed text-slate-600 dark:text-slate-300">
                <p>
                  Кыргызско-Российский профессиональный лицей №28 объединяет общеобразовательную
                  подготовку и прикладное обучение рабочим и цифровым специальностям в селе
                  Беловодское.
                </p>
                <p>
                  Особая ценность лицея — живая связь поколений: директор, заместители, мастера
                  производственного обучения (устаты) и преподаватели помогают каждому студенту
                  раскрыть способности и обрести уверенную профессию.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {PROGRAMS.map((program) => (
                <article
                  key={program.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono-tabular font-semibold text-sky-700 dark:text-sky-400">
                        {program.index}
                      </span>
                      <span>{program.durationHint}</span>
                    </div>
                    <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {program.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {program.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
            <p className="mt-5 text-xs text-slate-500 dark:text-slate-400">
              Перечень направлений носит ознакомительный характер; точные сроки приёма и набор
              групп уточняются в приёмной комиссии лицея.
            </p>
          </div>
        </section>

        <LyceumHistorySection />

        <StaffDirectorySection staffMembers={mergedStaff} onLocateOnMap={handleLocateOnMap} />

        <ScheduleAndAdmissionsSection
          bellSchedule={activeBellSchedule}
          groupSchedules={activeGroupSchedules}
        />

        <LyceumMapSection focusedZoneId={focusedZoneId} />

        <GitHubIntegrationSection defaultGithubRepo={portalState.defaultGithubRepo} />

        {/* News & Announcements */}
        <section
          id="news"
          className="py-20 border-t border-slate-200/80 dark:border-slate-800/80"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="mb-10">
              <p className="text-xs font-semibold tracking-widest uppercase text-sky-700 dark:text-sky-400">
                Объявления
              </p>
              <h2 className="mt-2 text-3xl md:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                Новости и ориентиры портала
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {activeNews.map((item) => (
                <article
                  key={item.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6"
                >
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-sky-700 dark:text-sky-400">
                      {item.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.dateLabel}</span>
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.body}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Contacts */}
        <section
          id="contacts"
          className="py-20 border-t border-slate-200/80 dark:border-slate-800/80"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8">
                <p className="text-xs font-semibold tracking-widest uppercase text-sky-700 dark:text-sky-400">
                  Обратная связь
                </p>
                <h2 className="mt-2 font-display text-3xl font-semibold text-slate-900 dark:text-slate-100">
                  Контакты Лицея №28
                </h2>

                <dl className="mt-6 space-y-5 text-sm">
                  <div className="flex items-start gap-3.5">
                    <MapPin className="w-5 h-5 text-sky-700 dark:text-sky-400 mt-0.5 shrink-0" />
                    <div>
                      <dt className="font-semibold text-slate-900 dark:text-slate-100">Адрес</dt>
                      <dd className="mt-0.5 text-slate-600 dark:text-slate-400">
                        {LYCEUM_INFO.location}
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-3.5">
                    <Phone className="w-5 h-5 text-sky-700 dark:text-sky-400 mt-0.5 shrink-0" />
                    <div>
                      <dt className="font-semibold text-slate-900 dark:text-slate-100">Телефон</dt>
                      <dd className="mt-0.5">
                        <a
                          href={LYCEUM_INFO.phoneHref}
                          className="font-mono-tabular text-sky-700 dark:text-sky-400 hover:underline"
                        >
                          {LYCEUM_INFO.phone}
                        </a>
                      </dd>
                    </div>
                  </div>
                </dl>
              </div>

              <div className="lg:col-span-6 bg-[#0F2442] text-white rounded-2xl p-8 flex flex-col justify-between">
                <div>
                  <h3 className="font-display text-2xl font-semibold">
                    Приёмная комиссия и справки
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-sky-100/90">
                    По вопросам поступления, перечня документов, расписания занятий и встреч с
                    администрацией звоните по контактному номеру лицея или оставьте онлайн-заявку.
                  </p>
                </div>
                <div className="mt-8 flex flex-wrap gap-3">
                  <a
                    href={LYCEUM_INFO.phoneHref}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-[#0F2442] text-sm font-semibold hover:bg-sky-50 transition-colors"
                  >
                    <Phone className="w-4 h-4" />
                    Позвонить: {LYCEUM_INFO.phone}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#0B172B] text-slate-300 border-t border-slate-800">
        <div className="mx-auto max-w-6xl px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <p className="font-display text-base font-semibold text-white">
              {LYCEUM_INFO.fullName}
            </p>
            <p className="text-xs text-slate-400 mt-1">{LYCEUM_INFO.location}</p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
            <button
              type="button"
              onClick={() => setAdminOpen(true)}
              className="hover:text-white underline underline-offset-4 cursor-pointer"
            >
              Кабинет администратора
            </button>
            <span>© {new Date().getFullYear()} Лицей №28</span>
          </div>
        </div>
      </footer>

      {showBackTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Наверх"
          className="fixed right-5 bottom-5 z-30 w-11 h-11 rounded-xl bg-slate-900 dark:bg-sky-700 text-white shadow-lg flex items-center justify-center hover:bg-slate-800 dark:hover:bg-sky-600 transition-colors cursor-pointer"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}

      <AdminCabinetModal
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        staffMembers={mergedStaff}
        newsItems={activeNews}
        bellSchedule={activeBellSchedule}
        groupSchedules={activeGroupSchedules}
        defaultGithubRepo={portalState.defaultGithubRepo}
        onPortalUpdated={loadPortalState}
      />
    </div>
  );
}
