import { useState } from 'react';
import { CheckCircle2, Clock, GraduationCap, Send } from 'lucide-react';
import {
  PROGRAMS,
  type BellSlot,
  type GroupScheduleItem,
} from '../data/lyceumData';

interface ScheduleAndAdmissionsSectionProps {
  bellSchedule: BellSlot[];
  groupSchedules: GroupScheduleItem[];
}

export function ScheduleAndAdmissionsSection({
  bellSchedule,
  groupSchedules,
}: ScheduleAndAdmissionsSectionProps) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [programTitle, setProgramTitle] = useState(PROGRAMS[0].title);
  const [educationBase, setEducationBase] = useState<'После 9 класса' | 'После 11 класса'>(
    'После 9 класса',
  );
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/portal/admissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          programTitle,
          educationBase,
          comment: comment.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: data.error || 'Не удалось отправить заявку. Проверьте заполненные поля.',
        });
        return;
      }

      setFullName('');
      setPhone('');
      setComment('');
      setFeedback({
        type: 'success',
        text: 'Ваша заявка принята и сохранена для приёмной комиссии Лицея №28. Администратор свяжется с вами для уточнения документов.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'Ошибка соединения при отправке заявки. Попробуйте ещё раз.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="schedule-admissions"
      className="py-20 border-t border-slate-200/80 dark:border-slate-800/80"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Bell & Group Timetable */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              <p className="text-xs font-semibold tracking-widest uppercase text-sky-700 dark:text-sky-400">
                Учебный ритм
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                Расписание звонков и групп
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Актуальный график учебных пар, перемен и закреплённых кабинетов (данные
                обновляются через кабинет администратора).
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <Clock className="w-4 h-4 text-sky-700 dark:text-sky-400" />
                <span>Расписание звонков</span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {bellSchedule.map((slot, idx) => (
                  <div
                    key={idx}
                    className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-sm"
                  >
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {slot.pair}
                    </span>
                    <span className="font-mono-tabular text-sky-800 dark:text-sky-300 font-semibold">
                      {slot.time}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {slot.breakNote}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <GraduationCap className="w-4 h-4 text-sky-700 dark:text-sky-400" />
                <span>Учебные группы и кураторы</span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {groupSchedules.map((group) => (
                  <div key={group.id} className="p-5 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono-tabular text-xs font-bold text-sky-800 dark:text-sky-300">
                          {group.groupName}
                        </span>
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {group.specialty}
                        </span>
                      </div>
                      <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                        {group.room} · Куратор: {group.curator}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {group.mondayToFriday}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Online Admissions Form */}
          <div
            id="apply"
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-7"
          >
            <p className="text-xs font-semibold tracking-widest uppercase text-sky-700 dark:text-sky-400">
              Поступление в лицей
            </p>
            <h3 className="mt-2 font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
              Онлайн-заявка абитуриента
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Оставьте предварительную заявку — приёмная комиссия проконсультирует вас по документам
              и срокам зачисления.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="apply-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  ФИО абитуриента
                </label>
                <input
                  id="apply-name"
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Например, Асанов Нурсултан"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600/30"
                />
              </div>

              <div>
                <label
                  htmlFor="apply-phone"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Телефон (WhatsApp / звонок)
                </label>
                <input
                  id="apply-phone"
                  type="tel"
                  required
                  minLength={6}
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+996 555 00 00 00"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600/30"
                />
              </div>

              <div>
                <label
                  htmlFor="apply-program"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Желаемое направление
                </label>
                <select
                  id="apply-program"
                  value={programTitle}
                  onChange={(e) => setProgramTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                >
                  {PROGRAMS.map((p) => (
                    <option key={p.id} value={p.title}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Базовое образование
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(['После 9 класса', 'После 11 класса'] as const).map((base) => (
                    <button
                      key={base}
                      type="button"
                      onClick={() => setEducationBase(base)}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        educationBase === base
                          ? 'bg-sky-700 text-white border-sky-700'
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {base}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="apply-comment"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Вопрос или комментарий (необязательно)
                </label>
                <textarea
                  id="apply-comment"
                  rows={2}
                  maxLength={500}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Удобное время для звонка или вопрос о документах..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600/30"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-900 dark:bg-sky-700 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-sky-600 transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {submitting ? 'Отправка...' : 'Отправить заявку'}
              </button>

              {feedback && (
                <div
                  role="status"
                  className={`p-3.5 rounded-xl border text-xs leading-relaxed flex items-start gap-2 ${
                    feedback.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                      : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                  }`}
                >
                  {feedback.type === 'success' && (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
