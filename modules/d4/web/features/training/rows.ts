import type { DevelopmentNeedVersion } from "../../../development/types";
import type { TrainingVersion } from "../../../training/types";
import { trainingSessionKey } from "../../../shared/rules";
import { msg } from "../../../shared/text";
import { trainingDecision, type Snapshot } from "../../data/selectors";

/**
 * Same rule as Development Requirement (interview 13 Nov 2026, 1:08:36): a training HR has nothing left to do on leaves
 * the default list; its record stays on its detail and history pages. That is a Completed training whose result is
 * decided, and a Cancelled one, whose requirement already asks for a new training. A Completed training still waiting
 * for HR's follow-up or reassessment stays listed.
 */
export const isTrainingArchived = (snapshot: Snapshot, record: TrainingVersion) =>
  record.status === "Cancelled" || (record.status === "Completed" && !trainingDecision(snapshot, record));

/** Two or more trainings of one session (same activity and date), shown as one row of Training Tracking. */
export type TrainingSession = { readonly key: string; readonly activity: string; readonly date: string; readonly members: readonly TrainingVersion[] };
type ListRow = TrainingVersion | DevelopmentNeedVersion | TrainingSession;

/** Training Tracking also lists requirements still waiting for their first training (NO_TRAINING). */
export const isNeedRow = (row: ListRow): row is DevelopmentNeedVersion => "needId" in row;
export const isSessionRow = (row: ListRow): row is TrainingSession => "members" in row;

/**
 * The same training for many people filled the list with identical rows, one per person (user, 6 Dec 2026). Trainings
 * of one session become one row; a session with a single training stays a plain row, so an employee's own list and the
 * rows Katalon opens after searching a name do not change. Group after filtering: a row holds the trainings that matched.
 */
export function groupSessions(items: readonly TrainingVersion[]): (TrainingVersion | TrainingSession)[] {
  const sessions = new Map<string, TrainingVersion[]>();
  for (const item of items) {
    const key = trainingSessionKey(item);
    sessions.set(key, [...(sessions.get(key) ?? []), item]);
  }
  return [...sessions].map(([key, members]) => members.length === 1 ? members[0] : { key, activity: members[0].activity.trim(), date: members[0].date, members });
}

/** Every visible training of a session, whatever the list filters: the participants a session row or a detail page names. */
export const sessionMembers = (items: readonly TrainingVersion[], of: Pick<TrainingVersion, "activity" | "date">) => {
  const key = trainingSessionKey(of);
  return items.filter((item) => trainingSessionKey(item) === key);
};

/**
 * The DataTable noun for Training Tracking. A requirement waiting for training is not a training, so the count named
 * "26 training" when the No training yet filter showed 26 requirements (live check 6 Dec 2026). Pass the training
 * DataTable pins after a save too: it is counted even when the filter no longer matches it.
 */
export const trainingListNoun = (rows: readonly ListRow[]) => {
  const waiting = rows.filter(isNeedRow).length;
  return !waiting ? msg("trainings") : waiting === rows.length ? msg("requirements") : msg("rows");
};
