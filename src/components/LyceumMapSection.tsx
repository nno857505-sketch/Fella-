import { useEffect, useState } from 'react';
import { Building2, Clock, Compass, ExternalLink, MapPin, Users } from 'lucide-react';
import { CAMPUS_ZONES, LYCEUM_INFO, type CampusZone } from '../data/lyceumData';

interface LyceumMapSectionProps {
  focusedZoneId: string | null;
}

type MapTab = 'geo' | 'campus';
type GeoProvider = 'osm' | 'google';

export function LyceumMapSection({ focusedZoneId }: LyceumMapSectionProps) {
  const [activeTab, setActiveTab] = useState<MapTab>('geo');
  const [geoProvider, setGeoProvider] = useState<GeoProvider>('osm');
  const [selectedZoneId, setSelectedZoneId] = useState<string>(CAMPUS_ZONES[0].id);

  useEffect(() => {
    if (focusedZoneId) {
      setSelectedZoneId(focusedZoneId);
      setActiveTab('campus');
    }
  }, [focusedZoneId]);

  const activeZone: CampusZone =
    CAMPUS_ZONES.find((z) => z.id === selectedZoneId) ?? CAMPUS_ZONES[0];

  return (
    <section
      id="map"
      className="py-20 border-t border-slate-200/80 dark:border-slate-800/80"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between mb-10">
          <div>
            <p className="text-xs font-semibold tracking-widest uppercase text-sky-700 dark:text-sky-400">
              Навигация и геолокация
            </p>
            <h2 className="mt-2 text-3xl md:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              Карта и расположение Лицея №28
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              Интерактивная карта села Беловодское с координатами учебного заведения и схема
              корпусов, кабинетов и мастерских лицея.
            </p>
          </div>

          <div
            className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 w-fit"
            role="tablist"
            aria-label="Режим отображения карты"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'geo'}
              onClick={() => setActiveTab('geo')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'geo'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Расположение в Беловодском
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'campus'}
              onClick={() => setActiveTab('campus')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'campus'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              План кампуса и корпусов
            </button>
          </div>
        </div>

        {activeTab === 'geo' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <Compass className="w-4 h-4 text-sky-700 dark:text-sky-400" />
                  <span className="font-mono-tabular">
                    {LYCEUM_INFO.coordinates.lat}° N, {LYCEUM_INFO.coordinates.lng}° E
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>с. Беловодское</span>
                </div>

                <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setGeoProvider('osm')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      geoProvider === 'osm'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    OpenStreetMap
                  </button>
                  <button
                    type="button"
                    onClick={() => setGeoProvider('google')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      geoProvider === 'google'
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Google Maps
                  </button>
                </div>
              </div>

              <div className="relative h-[400px] lg:h-[440px] bg-slate-100 dark:bg-slate-950">
                {geoProvider === 'osm' ? (
                  <iframe
                    title="Интерактивная карта села Беловодское — Лицей №28"
                    className="w-full h-full border-0"
                    loading="lazy"
                    src="https://www.openstreetmap.org/export/embed.html?bbox=74.0935%2C42.8205%2C74.1235%2C42.8385&layer=mapnik&marker=42.8294%2C74.1086"
                  />
                ) : (
                  <iframe
                    title="Google Карта — село Беловодское, Лицей №28"
                    className="w-full h-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    src="https://www.google.com/maps?q=Belovodskoye%2C+Kyrgyzstan&output=embed"
                  />
                )}
              </div>
            </div>

            <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-700 dark:text-sky-400">
                  <MapPin className="w-4 h-4" />
                  <span>Ориентир и адрес</span>
                </div>
                <h3 className="mt-3 font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
                  {LYCEUM_INFO.fullName}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {LYCEUM_INFO.location}
                </p>

                <dl className="mt-6 space-y-4 text-sm border-t border-slate-100 dark:border-slate-800 pt-5">
                  <div>
                    <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Часы приёма абитуриентов
                    </dt>
                    <dd className="mt-1 text-slate-800 dark:text-slate-200 font-mono-tabular">
                      Пн–Пт 08:30–17:00 · Сб 09:00–13:00
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Контактный телефон
                    </dt>
                    <dd className="mt-1">
                      <a
                        href={LYCEUM_INFO.phoneHref}
                        className="font-mono-tabular font-semibold text-sky-700 dark:text-sky-400 hover:underline"
                      >
                        {LYCEUM_INFO.phone}
                      </a>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Как добраться
                    </dt>
                    <dd className="mt-1 text-slate-600 dark:text-slate-400 leading-relaxed">
                      Центральная часть села Беловодское (вдоль трассы Бишкек — Кара-Балта). Точный
                      проезд к главному корпусу можно уточнить в приёмной по телефону.
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-2.5">
                <a
                  href="https://www.google.com/maps/search/?api=1&query=Belovodskoye+Kyrgyzstan"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-between px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-sky-700 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-sky-600 transition-colors"
                >
                  <span>Открыть маршрут в Google Maps</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <a
                  href="https://www.openstreetmap.org/?mlat=42.8294&mlon=74.1086#map=15/42.8294/74.1086"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-between px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <span>Открыть в OpenStreetMap</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => setActiveTab('campus')}
                  className="inline-flex items-center justify-between px-4 py-2.5 rounded-xl border border-sky-700/30 dark:border-sky-400/30 text-sky-800 dark:text-sky-300 text-xs font-semibold hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors cursor-pointer"
                >
                  <span>Перейти к плану корпусов кампуса</span>
                  <Building2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </aside>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800 mb-4">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Нажмите на корпус или мастерскую на плане, чтобы узнать расположение педагогов
                </span>
                <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                  8 зон кампуса
                </span>
              </div>

              <div className="w-full overflow-x-auto">
                <svg
                  viewBox="0 0 800 500"
                  className="w-full h-auto min-w-[560px] rounded-xl bg-[#F4F6FA] dark:bg-[#0D1626] border border-slate-200/80 dark:border-slate-800"
                  role="img"
                  aria-label="Интерактивный план территории Лицея №28"
                >
                  {/* Campus pathways & courtyard */}
                  <rect
                    x="20"
                    y="20"
                    width="760"
                    height="460"
                    rx="14"
                    fill="none"
                    stroke="currentColor"
                    className="text-slate-300 dark:text-slate-700"
                    strokeDasharray="6 6"
                  />
                  <path
                    d="M 28 182 H 772 M 28 346 H 772 M 295 36 V 346 M 595 170 V 346"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="text-slate-200 dark:text-slate-800"
                    fill="none"
                  />
                  <text
                    x="400"
                    y="186"
                    textAnchor="middle"
                    className="fill-slate-400 dark:fill-slate-600 text-[10px] font-semibold tracking-widest uppercase"
                  >
                    Центральная аллея кампуса · с. Беловодское
                  </text>

                  {CAMPUS_ZONES.map((zone) => {
                    const isSelected = zone.id === activeZone.id;
                    return (
                      <g
                        key={zone.id}
                        onClick={() => setSelectedZoneId(zone.id)}
                        className="cursor-pointer group"
                        role="button"
                        tabIndex={0}
                        aria-label={`${zone.title} (${zone.code})`}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedZoneId(zone.id);
                          }
                        }}
                      >
                        <rect
                          x={zone.x}
                          y={zone.y}
                          width={zone.width}
                          height={zone.height}
                          rx="12"
                          className={`transition-all duration-150 ${
                            isSelected
                              ? 'fill-sky-700 dark:fill-sky-600 stroke-sky-900 dark:stroke-sky-300'
                              : 'fill-white dark:fill-slate-800 stroke-slate-300 dark:stroke-slate-700 group-hover:stroke-sky-600 dark:group-hover:stroke-sky-400'
                          }`}
                          strokeWidth={isSelected ? 2.5 : 1.5}
                        />
                        <text
                          x={zone.x + 14}
                          y={zone.y + 24}
                          className={`text-[11px] font-mono font-semibold ${
                            isSelected
                              ? 'fill-sky-100'
                              : 'fill-sky-700 dark:fill-sky-400'
                          }`}
                        >
                          {zone.code} · {zone.category}
                        </text>
                        <foreignObject
                          x={zone.x + 14}
                          y={zone.y + 32}
                          width={zone.width - 28}
                          height={zone.height - 42}
                        >
                          <div
                            className={`text-xs font-semibold leading-snug ${
                              isSelected
                                ? 'text-white'
                                : 'text-slate-800 dark:text-slate-100'
                            }`}
                          >
                            {zone.title}
                          </div>
                        </foreignObject>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono-tabular font-semibold text-sky-700 dark:text-sky-400">
                    {activeZone.code}
                  </span>
                  <span>{activeZone.category}</span>
                </div>

                <h3 className="mt-2 font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
                  {activeZone.title}
                </h3>

                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                    {activeZone.floor}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                    <Clock className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                    {activeZone.hours}
                  </span>
                </div>

                <p className="mt-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {activeZone.description}
                </p>

                <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
                  <h4 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                    <Users className="w-3.5 h-3.5" />
                    Преподаватели и руководство
                  </h4>
                  <ul className="space-y-2">
                    {activeZone.keyPeople.map((personName) => (
                      <li
                        key={personName}
                        className="text-sm text-slate-800 dark:text-slate-200"
                      >
                        {personName}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5">
                {CAMPUS_ZONES.map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => setSelectedZoneId(z.id)}
                    className={`px-2.5 py-1 text-xs font-mono-tabular rounded-md border transition-colors cursor-pointer ${
                      z.id === activeZone.id
                        ? 'bg-sky-700 text-white border-sky-700'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-sky-600'
                    }`}
                  >
                    {z.code}
                  </button>
                ))}
              </div>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}
