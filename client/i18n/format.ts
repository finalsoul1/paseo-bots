import type { JournalText } from "../../shared/activity";
import type { BotLimitText, BotProblemText } from "../../shared/bot";
import type { ScheduleText } from "../../shared/routines";
import type { RelativeTimeText } from "../../shared/time";
import type { Translate } from "./index";

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

/** For `relativeTime(iso, Date.now(), relativeTimeText(t))`. */
export function relativeTimeText(t: Translate): RelativeTimeText {
  return {
    justNow: t("app.time.justNow"),
    minutesAgo: (minutes) => t("app.time.minutesAgo", { minutes }),
    hoursAgo: (hours) => t("app.time.hoursAgo", { hours }),
    daysAgo: (days) => t("app.time.daysAgo", { days }),
  };
}

/** For `describeSchedule(schedule, scheduleText(t))` and `describeCron(expression, scheduleText(t))`. */
export function scheduleText(t: Translate): ScheduleText {
  return {
    webhook: t("app.schedule.webhook"),
    once: (at) => t("app.schedule.once", { at }),
    everyHoursShort: (hours) => t("app.schedule.everyHoursShort", { hours }),
    everyMinutesShort: (minutes) => t("app.schedule.everyMinutesShort", { minutes }),
    everyDay: t("app.schedule.everyDay"),
    weekdays: t("app.schedule.weekdays"),
    weekdayNames: WEEKDAYS.map((day) => t(`app.schedule.weekdayShort.${day}`)),
    everyWeekday: WEEKDAYS.map((day) => t(`app.schedule.everyWeekday.${day}`)),
    listSeparator: t("app.schedule.listSeparator"),
    daysAt: (days, time) => t("app.schedule.daysAt", { days, time }),
    everyMinute: t("app.schedule.everyMinute"),
    everyMinutes: (minutes) => t("app.schedule.everyMinutes", { minutes }),
    everyHour: t("app.schedule.everyHour"),
    everyHourAt: (minute) => t("app.schedule.everyHourAt", { minute }),
    everyHours: (hours) => t("app.schedule.everyHours", { hours }),
    everyHoursAt: (hours, minute) => t("app.schedule.everyHoursAt", { hours, minute }),
    daily: t("app.schedule.daily"),
    weekends: t("app.schedule.weekends"),
  };
}


/** For `journalSummary(row, botName, journalText(t))`, `journalSource(row, journalText(t))` and `dayName(day, now, journalText(t))`. */
export function journalText(t: Translate): JournalText {
  return {
    you: t("app.journal.you"),
    topic: (name) => t("app.journal.topic", { name }),
    created: (who, target, lines) => lines ? t("app.journal.createdWithLines", { who, target, count: lines }) : t("app.journal.created", { who, target }),
    deleted: (who, target) => t("app.journal.deleted", { who, target }),
    added: (who, lines, target) => t("app.journal.added", { who, target, count: lines }),
    removed: (who, lines, target) => t("app.journal.removed", { who, target, count: lines }),
    rewrote: (who, lines, target) => t("app.journal.rewrote", { who, target, count: lines }),
    undo: t("app.journal.undo"),
    outside: t("app.journal.outside"),
    fromChat: (title) => t("app.journal.fromChat", { title }),
    inSettings: t("app.journal.inSettings"),
    today: t("app.journal.today"),
    yesterday: t("app.journal.yesterday"),
  };
}

/** For `botLimits(bot, facts, botLimitText(t))`. */
export function botLimitText(t: Translate): BotLimitText {
  return {
    asksBeforeTools: t("panel.limits.asksBeforeTools"),
    noContact: t("panel.limits.noContact"),
    asksBeforeContact: t("panel.limits.asksBeforeContact"),
    noApps: t("panel.limits.noApps"),
    noSchedule: t("panel.limits.noSchedule"),
    confirmsChanges: t("panel.limits.confirmsChanges"),
  };
}

/** For `botProblems(bot, isLocalHost, botProblemText(t))`. */
export function botProblemText(t: Translate): BotProblemText {
  return {
    noName: t("panel.problems.noName"),
    noProvider: t("panel.problems.noProvider"),
    noFolder: t("panel.problems.noFolder"),
    soulTooLarge: (kilobytes) => t("panel.problems.soulTooLarge", { kilobytes }),
  };
}
