import { useState } from 'react';
import { BookOpen, ArrowRight } from 'lucide-react';
import { HISTORY_MILESTONES } from '../data/lyceumData';

export function LyceumHistorySection() {
  const [activeId, setActiveId] = useState<string>(HISTORY_MILESTONES[0].id);
  const activeChapter =
    HISTORY_MILESTONES.find((m) => m.id === activeId) ?? HISTORY_MILESTONES[0];

  return (
    <section
      id="history"
      className="py-20 border-t border-slate-200/80 dark:border-slate-800/80"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mb-12">
          <div>
            <p className="text-xs font-semibold tracking-widest uppercase text-sky-700 dark:text-sky-400">
              Летопись учебного заведения
            </p>
            <h2 className="mt-2 text-3xl md:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              История Лицея №28
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            От первых мастерских в селе Беловодское до современного Кыргызско-Российского
            профессионального лицея с ИТ-классами и школой наставников-устатов.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4 flex flex-col gap-2">
            {HISTORY_MILESTONES.map((item) => {
              const isSelected = item.id === activeChapter.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  className={`text-left p-5 rounded-xl border transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                    isSelected
                      ? 'bg-white dark:bg-slate-900 border-sky-700/40 dark:border-sky-400/50 shadow-sm'
                      : 'bg-transparent border-slate-200 dark:border-slate-800 hover:bg-white/70 dark:hover:bg-slate-900/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono-tabular font-semibold text-sky-800 dark:text-sky-300">
                      {item.index}. {item.period}
                    </span>
                    <ArrowRight
                      className={`w-4 h-4 transition-transform ${
                        isSelected
                          ? 'text-sky-700 dark:text-sky-400 translate-x-0.5'
                          : 'opacity-40'
                      }`}
                    />
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    {item.title}
                  </h3>
                </button>
              );
            })}
          </div>

          <article className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 md:p-10">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <BookOpen className="w-4 h-4 text-sky-700 dark:text-sky-400" />
              <span>Глава {activeChapter.index}</span>
              <span aria-hidden="true">·</span>
              <span>{activeChapter.period}</span>
            </div>

            <h3 className="mt-3 font-display text-2xl md:text-3xl font-semibold text-slate-900 dark:text-slate-100 text-balance">
              {activeChapter.title}
            </h3>
            <p className="mt-1.5 text-sm font-medium text-sky-800 dark:text-sky-300">
              {activeChapter.subtitle}
            </p>

            <div className="my-6 border-t border-slate-200 dark:border-slate-800" />

            <p className="text-base leading-relaxed text-slate-700 dark:text-slate-300 max-w-prose first-letter:text-4xl first-letter:font-display first-letter:font-semibold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:text-sky-900 dark:first-letter:text-sky-300">
              {activeChapter.summary}
            </p>

            <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4">
                Ключевые вехи этапа
              </h4>
              <ul className="space-y-3">
                {activeChapter.highlights.map((point, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300"
                  >
                    <span className="font-mono-tabular text-xs font-semibold text-sky-700 dark:text-sky-400 mt-0.5">
                      0{idx + 1}
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
              Примечание: точные архивные даты, фотографии выпусков и памятные приказы могут быть
              дополнены администрацией лицея.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
