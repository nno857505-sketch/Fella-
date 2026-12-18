import { useMemo, useState } from 'react';
import { Search, MapPin, Sparkles, X, UserCheck } from 'lucide-react';
import {
  CAMPUS_ZONES,
  type StaffCategory,
  type StaffMember,
} from '../data/lyceumData';

interface StaffDirectorySectionProps {
  staffMembers: StaffMember[];
  onLocateOnMap: (zoneId: string) => void;
}

type FilterOption = 'all' | StaffCategory;

const FILTER_TABS: Array<{ id: FilterOption; label: string }> = [
  { id: 'all', label: 'Весь коллектив' },
  { id: 'administration', label: 'Директор и руководство' },
  { id: 'ustat', label: 'Устаты и мастера' },
  { id: 'teacher', label: 'Преподаватели' },
];

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase();
}

function StaffAvatar({
  person,
  sizeClass,
  bgClass,
}: {
  person: StaffMember;
  sizeClass: string;
  bgClass: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (person.photoUrl && !imgFailed) {
    return (
      <img
        src={person.photoUrl}
        alt={person.name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} object-cover shrink-0 border border-slate-200 dark:border-slate-700`}
      />
    );
  }
  return (
    <div
      className={`${sizeClass} ${bgClass} flex items-center justify-center font-display font-semibold shrink-0`}
    >
      {getInitials(person.name)}
    </div>
  );
}

export function StaffDirectorySection({
  staffMembers,
  onLocateOnMap,
}: StaffDirectorySectionProps) {
  const [filter, setFilter] = useState<FilterOption>('all');
  const [query, setQuery] = useState('');
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null);

  const featuredTeacher = useMemo(
    () => staffMembers.find((m) => m.isFeatured) ?? null,
    [staffMembers],
  );

  const director = useMemo(
    () => staffMembers.find((m) => m.id === 'masylov-askar') ?? null,
    [staffMembers],
  );

  const filteredMembers = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('ru');
    return staffMembers.filter((person) => {
      const matchesFilter = filter === 'all' || person.category === filter;
      if (!matchesFilter) return false;
      if (!normalized) return true;
      const haystack = [
        person.name,
        person.alternateName ?? '',
        person.role,
        person.subject,
        person.shortBio,
      ]
        .join(' ')
        .toLocaleLowerCase('ru');
      return haystack.includes(normalized);
    });
  }, [filter, query, staffMembers]);

  const zoneTitleFor = (zoneId: string) =>
    CAMPUS_ZONES.find((z) => z.id === zoneId)?.title ?? 'Кампус Лицея №28';

  return (
    <section
      id="staff"
      className="py-20 border-t border-slate-200/80 dark:border-slate-800/80"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between mb-10">
          <div>
            <p className="text-xs font-semibold tracking-widest uppercase text-sky-700 dark:text-sky-400">
              Руководство, устаты и педагоги
            </p>
            <h2 className="mt-2 text-3xl md:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              Люди и биографии Лицея №28
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              Директор, заместители, мастера-устаты и преподаватели, создающие живую школу знаний и
              ремесла в селе Беловодское. Нажмите на карточку, чтобы прочитать биографию.
            </p>
          </div>

          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск по имени, устату, предмету..."
              aria-label="Поиск сотрудников лицея"
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600/30 focus:border-sky-700 dark:focus:border-sky-400"
            />
          </div>
        </div>

        {(director || featuredTeacher) && !query.trim() && filter === 'all' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-10 items-stretch">
            {director && (
              <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <UserCheck className="w-4 h-4 text-sky-700 dark:text-sky-400" />
                    <span>Руководитель учебного заведения</span>
                    <span aria-hidden="true">·</span>
                    <span>Директор</span>
                  </div>
                  <div className="mt-5 flex items-start gap-4">
                    <StaffAvatar
                      person={director}
                      sizeClass="w-16 h-16 rounded-2xl text-xl"
                      bgClass="bg-slate-900 dark:bg-sky-900 text-white"
                    />
                    <div>
                      <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
                        {director.name}
                      </h3>
                      <p className="text-sm font-medium text-sky-800 dark:text-sky-300 mt-0.5">
                        {director.role}
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {director.shortBio}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                  <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {zoneTitleFor(director.campusZoneId)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedStaff(director)}
                    className="text-sm font-semibold text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Открыть биографию →
                  </button>
                </div>
              </article>
            )}

            {featuredTeacher && (
              <article className="bg-gradient-to-br from-[#FBF9F5] to-[#F2ECE1] dark:from-[#141E30] dark:to-[#1A263C] border border-amber-900/15 dark:border-amber-400/20 rounded-2xl p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs text-amber-900/80 dark:text-amber-300/90">
                    <Sparkles className="w-4 h-4" />
                    <span>Особое признание студентов</span>
                    <span aria-hidden="true">·</span>
                    <span>{featuredTeacher.subject}</span>
                  </div>
                  <div className="mt-5 flex items-start gap-4">
                    <StaffAvatar
                      person={featuredTeacher}
                      sizeClass="w-16 h-16 rounded-2xl text-xl"
                      bgClass="bg-amber-900 dark:bg-amber-500/20 text-amber-50 dark:text-amber-200 border border-amber-700/20"
                    />
                    <div>
                      <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
                        {featuredTeacher.name}
                      </h3>
                      <p className="text-sm font-medium text-amber-900 dark:text-amber-300 mt-0.5">
                        {featuredTeacher.featuredCaption}
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                    {featuredTeacher.shortBio}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-amber-900/10 dark:border-amber-300/15 flex items-center justify-between gap-4">
                  <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
                    {zoneTitleFor(featuredTeacher.campusZoneId)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedStaff(featuredTeacher)}
                    className="text-sm font-semibold text-amber-900 dark:text-amber-300 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Читать биографию →
                  </button>
                </div>
              </article>
            )}
          </div>
        )}

        <div
          className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-200/60 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 w-fit mb-8"
          role="tablist"
          aria-label="Фильтр категорий коллектива"
        >
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {filteredMembers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 py-14 text-center text-sm text-slate-500 dark:text-slate-400">
            По вашему запросу сотрудники не найдены. Попробуйте изменить фильтр или строку поиска.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredMembers.map((person) => (
              <article
                key={person.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between transition-colors hover:border-sky-700/40 dark:hover:border-sky-400/40"
              >
                <div>
                  <div className="flex items-start gap-3.5">
                    <StaffAvatar
                      person={person}
                      sizeClass="w-12 h-12 rounded-xl text-base"
                      bgClass={
                        person.isFeatured
                          ? 'bg-amber-900 text-amber-50 dark:bg-amber-500/20 dark:text-amber-200'
                          : person.category === 'ustat'
                            ? 'bg-emerald-900 text-emerald-50 dark:bg-emerald-500/20 dark:text-emerald-200'
                            : 'bg-slate-800 text-white dark:bg-slate-800 dark:text-sky-200'
                      }
                    />
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                        {person.name}
                      </h3>
                      <p className="mt-1 text-xs text-sky-800 dark:text-sky-300 font-medium">
                        {person.role} · {person.subject}
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {person.shortBio}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onLocateOnMap(person.campusZoneId)}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-sky-700 dark:hover:text-sky-400 transition-colors cursor-pointer truncate"
                    title="Показать на карте кампуса"
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{zoneTitleFor(person.campusZoneId)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedStaff(person)}
                    className="text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Биография →
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {selectedStaff && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="staff-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedStaff(null);
          }}
        >
          <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 md:p-8 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <StaffAvatar
                  person={selectedStaff}
                  sizeClass="w-14 h-14 rounded-2xl text-lg"
                  bgClass={
                    selectedStaff.isFeatured
                      ? 'bg-amber-900 text-amber-50'
                      : 'bg-slate-900 text-white dark:bg-sky-900'
                  }
                />
                <div>
                  <p className="text-xs font-medium text-sky-700 dark:text-sky-400">
                    {selectedStaff.role} · {selectedStaff.subject}
                  </p>
                  <h3
                    id="staff-modal-title"
                    className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-slate-100"
                  >
                    {selectedStaff.name}
                  </h3>
                  {selectedStaff.featuredCaption && (
                    <p className="mt-1 text-sm font-medium text-amber-800 dark:text-amber-300">
                      {selectedStaff.featuredCaption}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStaff(null)}
                aria-label="Закрыть биографию"
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="my-6 border-t border-slate-200 dark:border-slate-800" />

            <div className="space-y-4 text-sm md:text-base leading-relaxed text-slate-700 dark:text-slate-300">
              {selectedStaff.fullBiography.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>

            <dl className="mt-7 grid grid-cols-1 gap-3 text-sm">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 border border-slate-200/70 dark:border-slate-800">
                <dt className="text-xs font-semibold text-sky-800 dark:text-sky-300">
                  Направление деятельности и наставничества
                </dt>
                <dd className="mt-1 text-slate-700 dark:text-slate-300">
                  {selectedStaff.mentorshipFocus}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 border border-slate-200/70 dark:border-slate-800">
                <dt className="text-xs font-semibold text-sky-800 dark:text-sky-300">
                  Образование и квалификация
                </dt>
                <dd className="mt-1 text-slate-700 dark:text-slate-300">
                  {selectedStaff.educationNote}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 border border-slate-200/70 dark:border-slate-800">
                <dt className="text-xs font-semibold text-sky-800 dark:text-sky-300">
                  Опыт и вклад в лицей
                </dt>
                <dd className="mt-1 text-slate-700 dark:text-slate-300">
                  {selectedStaff.experienceNote} — {selectedStaff.achievementsNote}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  const zone = selectedStaff.campusZoneId;
                  setSelectedStaff(null);
                  onLocateOnMap(zone);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 transition-colors cursor-pointer"
              >
                <MapPin className="w-4 h-4" />
                Показать на карте кампуса
              </button>
              <button
                type="button"
                onClick={() => setSelectedStaff(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
