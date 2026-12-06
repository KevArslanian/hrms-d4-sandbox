"use client";

import Link from "next/link";
import { useMemo } from "react";
import { trainingSessionKey } from "../../../shared/rules";
import type { TrainingVersion } from "../../../training/types";
import { useSnapshot } from "../../data/D4DataProvider";
import { employeeById, formatDate, trainings, visibleEmployees } from "../../data/selectors";
import { useLanguage } from "../../i18n/LanguageProvider";
import { Button, Notice, StatusBadge } from "../../ui/primitives";
import { FormModal } from "../../ui/forms";

const STATUS_ORDER = ["Planned", "In Progress", "Completed", "Cancelled"];

/** Employee cell of a session row: how many people, then their names, so the row still says who is on it. */
export function SessionPeople({ members }: { members: readonly TrainingVersion[] }) {
  const snapshot = useSnapshot();
  const { t } = useLanguage();
  const names = members.map((item) => employeeById(snapshot, item.employeeId)?.fullName ?? "—").sort((a, b) => a.localeCompare(b));
  // Three names and a count: with 48 people the full list pushed the table sideways.
  const shown = names.slice(0, 3).join(", ") + (names.length > 3 ? ` ${t("+{count} more", { count: names.length - 3 })}` : "");
  return <span data-testid="session-people" className="block min-w-[140px] max-w-[260px] whitespace-normal">
    <strong className="block font-semibold text-ink">{t("{count} participants", { count: members.length })}</strong>
    <span title={names.join(", ")} className="line-clamp-2 text-xs text-ink-3 [overflow-wrap:anywhere]">{shown}</span>
  </span>;
}

/** Status cell of a session row: one badge per status with how many participants have it. */
export function SessionStatus({ members }: { members: readonly TrainingVersion[] }) {
  const counts = STATUS_ORDER.map((status) => [status, members.filter((item) => item.status === status).length] as const).filter(([, count]) => count);
  return <span data-testid="session-status" className="flex flex-col items-start gap-1">
    {counts.map(([status, count]) => <span key={status} className="inline-flex items-center gap-1.5"><StatusBadge status={status} />{counts.length > 1 || count > 1 ? <span className="text-xs tabular-nums text-ink-2">{count}</span> : null}</span>)}
  </span>;
}

/** Participants of one session, each linking to their own training (result and decision stay per person). */
export function SessionMembersList({ members, current }: { members: readonly TrainingVersion[]; current?: string }) {
  const snapshot = useSnapshot();
  const { t } = useLanguage();
  const sorted = [...members].sort((a, b) => (employeeById(snapshot, a.employeeId)?.fullName ?? "").localeCompare(employeeById(snapshot, b.employeeId)?.fullName ?? ""));
  return <ul data-testid="session-members" className="divide-y divide-line">
    {sorted.map((item) => {
      const employee = employeeById(snapshot, item.employeeId);
      return <li key={item.trainingId} data-testid="session-member" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-2.5">
        <span className="min-w-0">
          <span className="block font-semibold text-ink [overflow-wrap:anywhere]">{employee?.fullName ?? "—"}</span>
          <span className="block text-xs text-ink-3">{employee?.employeeId ?? ""}</span>
        </span>
        <span className="flex items-center gap-3">
          <StatusBadge status={item.status} />
          {item.trainingId === current ? <span className="text-xs text-ink-3">{t("This training")}</span>
            : <Link href={`/training/${item.trainingId}`} data-testid="link-session-member" className="text-sm font-semibold text-primary-600 hover:underline">{t("View Detail")}</Link>}
        </span>
      </li>;
    })}
  </ul>;
}

export function SessionMembersModal({ activity, date, members, onClose }: { activity: string; date: string; members: readonly TrainingVersion[]; onClose: () => void }) {
  const { t, language } = useLanguage();
  return <FormModal title={activity} description={`${formatDate(date, language)} · ${t("{count} participants", { count: members.length })}`} onClose={onClose}
    footer={<Button variant="secondary" data-testid="btn-modal-cancel" onClick={onClose}>{t("Close")}</Button>}>
    <SessionMembersList members={members} />
  </FormModal>;
}

/**
 * Requirements already on the session a form is typing (same name and date, not cancelled). The server refuses a second
 * training for them, so a form marks them before saving instead of failing on save (6 Dec 2026).
 */
export function useSessionNeeds(activity: string, date: string): ReadonlySet<string> {
  const snapshot = useSnapshot();
  return useMemo(() => {
    if (!activity.trim() || !date) return new Set<string>();
    const key = trainingSessionKey({ activity, date });
    return new Set(trainings(snapshot).filter((item) => item.status !== "Cancelled" && trainingSessionKey(item) === key).map((item) => item.developmentNeedId));
  }, [snapshot, activity, date]);
}

type OpenSession = { key: string; activity: string; date: string; count: number };

/** Sessions still open (Planned or In Progress) among the trainings this viewer can see, newest date first. */
function useOpenSessions(): OpenSession[] {
  const snapshot = useSnapshot();
  return useMemo(() => {
    const visible = new Set(visibleEmployees(snapshot).map((item) => item.id));
    const sessions = new Map<string, OpenSession>();
    for (const item of trainings(snapshot)) {
      if (!visible.has(item.employeeId) || (item.status !== "Planned" && item.status !== "In Progress")) continue;
      const key = trainingSessionKey(item);
      const found = sessions.get(key);
      sessions.set(key, found ? { ...found, count: found.count + 1 } : { key, activity: item.activity.trim(), date: item.date, count: 1 });
    }
    return [...sessions.values()].sort((a, b) => b.date.localeCompare(a.date));
  }, [snapshot]);
}

/**
 * Under every Training / activity field. A session only groups when the name and date match, so a name typed slightly
 * differently made a second "session" of the same training. The field suggests the names of open sessions (pass `listId`
 * to the input's `list`), and says when the name and date join one, or which date to pick to join it.
 */
export function SessionHint({ listId, activity, date, onPickDate }: { listId: string; activity: string; date: string; onPickDate: (date: string) => void }) {
  const { t, language } = useLanguage();
  const sessions = useOpenSessions();
  const names = [...new Set(sessions.map((item) => item.activity))];
  const typed = activity.trim() && trainingSessionKey({ activity, date: "" });
  const sameName = typed ? sessions.filter((item) => trainingSessionKey({ activity: item.activity, date: "" }) === typed) : [];
  const joins = sameName.find((item) => item.date === date);
  return <>
    <datalist id={listId}>{names.map((name) => <option key={name} value={name} />)}</datalist>
    {joins ? <div className="sm:col-span-2"><Notice><span data-testid="session-join-hint">{t("Masuk ke sesi yang sudah ada: {activity}, {date}, {count} peserta.", { activity: joins.activity, date: formatDate(joins.date, language), count: joins.count })}</span></Notice></div>
      : sameName.length > 0 && <div className="sm:col-span-2"><Notice>
        <span data-testid="session-date-hint">{t("Sesi dengan nama ini ada pada tanggal lain. Pilih tanggalnya agar peserta tergabung:")}</span>{" "}
        {sameName.slice(0, 3).map((item) => <button key={item.key} type="button" data-testid="btn-session-date" onClick={() => onPickDate(item.date)}
          className="mr-2 font-semibold underline underline-offset-2 hover:no-underline">{formatDate(item.date, language)} ({t("{count} participants", { count: item.count })})</button>)}
      </Notice></div>}
  </>;
}
