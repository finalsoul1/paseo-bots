import { useRpc } from "@getpaseo/plugin/client";
import { Modal, SettingsAction, SettingsCard, SettingsRow, SettingsSection } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { botLimits, botMcpServers, botSkills, estimateTokens, utf8Bytes, type Bot } from "../../shared/bot";
import { teamOf } from "../../shared/groups";
import { describeSchedule } from "../../shared/routines";
import { systemPromptRpc } from "../../shared/rpc";
import { relativeTime } from "../../shared/time";
import { useBotChats, useBotHost } from "../data";
import { MONO_FONT, MONO_PROPS } from "../native";
import { code, codeLine, ui } from "../typography";
import { useAppsCatalog, useAppsStatus } from "../library/apps";
import type { PanelProps } from "./BotPanel";
import { CardNote, DrillRow, SectionMeta } from "./controls";
import { useT, type Translate } from "../i18n";
import { botLimitText, relativeTimeText, scheduleText } from "../i18n/format";

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

// ---------------------------------------------------------------- overview

function size(t: Translate, text: string): string {
  return t("panel.overview.size", { size: (utf8Bytes(text) / 1000).toFixed(1), tokens: estimateTokens(text).toLocaleString() });
}

/** "Chief of Staff of Ops", "On Ops, led by Scout" or "No team". */
function teamLine(t: Translate, bot: Bot, groups: PanelProps["groups"]): string {
  const group = teamOf(bot.id, groups);
  if (!group) return t("panel.overview.noTeam");
  if (group.leadId === bot.id) return t("panel.overview.chiefOf", { team: group.name });
  return t("panel.overview.onTeam", { team: group.name });
}

export function OverviewSection({ colors, bot, library, groups, localHost, onSetup }: PanelProps) {
  const t = useT();
  const host = useBotHost(bot.hostId, localHost);
  const compose = useRpc(systemPromptRpc);
  const promptBot = useDebounced(bot, 600);
  const prompt = useQuery({
    // The server reads skills and teams from the saved settings, so changes there recompose too.
    queryKey: ["paseo-bots", "prompt", JSON.stringify(promptBot), host.isLocal, JSON.stringify(library.skills), JSON.stringify(groups)],
    queryFn: () => compose({ bot: promptBot, local: host.isLocal }),
    // Keep the previous composition while edits recompose it, so the card doesn't jump.
    placeholderData: (previous) => previous,
  });
  const [sheet, setSheet] = useState<"summary" | "prompt" | null>(null);

  const appsStatus = useAppsStatus();
  const appNames = new Map((useAppsCatalog(appsStatus.data?.configured ?? false).data?.apps ?? []).map((app) => [app.slug, app.name]));
  const tools = [
    ...botMcpServers(bot, library).map((server) => server.name),
    ...botSkills(bot, library).map((skill) => t("panel.overview.skillTool", { name: skill.id })),
    ...(appsStatus.data?.configured && host.isLocal ? bot.apps.map((slug) => t("panel.overview.appTool", { name: appNames.get(slug) ?? slug })) : []),
  ];
  const sections = prompt.data?.sections ?? [];

  return (
    <>
      <SettingsSection title={t("panel.overview.setup")}>
        <SettingsCard>
          <SettingsAction label={t("panel.overview.setUpWithBot")} hint={t("panel.overview.setUpHint")} actionLabel={t("panel.overview.start")} onPress={onSetup} />
        </SettingsCard>
      </SettingsSection>
      <SettingsSection title={t("panel.overview.about")}>
        <SettingsCard>
          <DrillRow colors={colors} label={t("panel.overview.summary")} hint={t("panel.overview.summaryHint")} onPress={() => setSheet("summary")} />
          <DrillRow colors={colors} label={t("panel.overview.systemPrompt")} hint={prompt.data ? size(t, prompt.data.systemPrompt) : prompt.isError ? t("panel.overview.composeFailed") : t("panel.common.loading")} onPress={() => setSheet("prompt")} />
        </SettingsCard>
      </SettingsSection>
      {sheet === "summary" ? (
        <Modal title={t("panel.overview.summary")} open onOpenChange={(next) => !next && setSheet(null)}>
          <Modal.Content>
            <SettingsCard>
              <SettingsRow label={t("panel.overview.does")} hint={bot.title || bot.description || t("panel.overview.noTitle")} />
              <SettingsRow label={t("panel.overview.team")} hint={teamLine(t, bot, groups)} />
              <SettingsRow label={t("panel.overview.canReach")} hint={tools.length ? tools.join(", ") : t("panel.overview.builtInOnly")} />
              <SettingsRow label={t("panel.overview.runs")} hint={bot.routines.length ? bot.routines.map((routine) => `${routine.name}: ${describeSchedule(routine.schedule, scheduleText(t))}${routine.enabled ? "" : ` ${t("panel.overview.paused")}`}`).join("\n") : t("panel.overview.onlyWhenMessaged")} />
              <SettingsRow label={t("panel.overview.wont")} hint={botLimits(bot, { local: host.isLocal, appsConfigured: !!appsStatus.data?.configured }, botLimitText(t)).join("\n")} />
            </SettingsCard>
          </Modal.Content>
        </Modal>
      ) : null}
      {sheet === "prompt" ? (
        <Modal title={t("panel.overview.systemPrompt")} open onOpenChange={(next) => !next && setSheet(null)}>
          <Modal.Content>
            <Text style={{ fontSize: ui(14), color: colors.foregroundMuted }}>{prompt.data ? t("panel.overview.sentWithSize", { size: size(t, prompt.data.systemPrompt) }) : t("panel.overview.sentWith")}</Text>
            {sections.length === 0 ? <CardNote colors={colors} text={prompt.isError ? t("panel.overview.composeFailed") : t("panel.common.loading")} loading={!prompt.isError} /> : null}
            {sections.map((section) => (
              <View key={section.title} style={{ gap: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
                  <Text style={{ fontSize: ui(14), color: colors.foreground }}>{section.title}</Text>
                  <SectionMeta colors={colors} text={size(t, section.text)} />
                </View>
                <View style={{ padding: 12, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface1 }}>
                  <Text selectable {...MONO_PROPS} style={{ fontFamily: MONO_FONT, fontSize: code(), lineHeight: codeLine(), color: colors.foreground }}>
                    {section.text}
                  </Text>
                </View>
              </View>
            ))}
          </Modal.Content>
        </Modal>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------- history

const SUMMARIZED = ["name", "title", "description", "avatar", "soul", "skillIds", "routines", "playbooks", "mcpServerIds", "apps", "alwaysAllow", "contactBots", "cwd", "hostId", "provider", "model", "modeId", "thinkingOptionId"] as const satisfies readonly (keyof Bot)[];

function summarize(t: Translate, before: Bot, after: Bot): string {
  const changed = SUMMARIZED.filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key])).map((key) => t(`panel.history.fields.${key}`));
  return changed.length ? t("panel.history.changedSince", { fields: changed.join(", ") }) : t("panel.history.sameAsNow");
}

export function HistorySection({ colors, bot, history, onRestore }: PanelProps) {
  const t = useT();
  const mine = history.filter((entry) => entry.botId === bot.id).reverse();
  return (
    <SettingsSection title={t("panel.history.earlierVersions")} info={t("panel.history.earlierInfo")}>
      <SettingsCard>
        {mine.length === 0 ? <CardNote colors={colors} text={t("panel.history.noEarlier")} /> : null}
        {mine.map((entry) => (
          <SettingsAction key={entry.at} label={t("panel.history.versionFrom", { when: relativeTime(entry.at, Date.now(), relativeTimeText(t)) })} hint={summarize(t, entry.snapshot, bot)} actionLabel={t("panel.history.restore")} onPress={() => onRestore(entry.snapshot)} />
        ))}
      </SettingsCard>
    </SettingsSection>
  );
}

// ---------------------------------------------------------------- usage

export function UsageSection({ bot, localHost }: PanelProps) {
  const t = useT();
  const host = useBotHost(bot.hostId, localHost);
  const chats = useBotChats(host, bot.id);
  const list = chats.data ?? [];
  const sum = (pick: (usage: NonNullable<(typeof list)[number]["lastUsage"]>) => number | undefined) =>
    list.reduce((total, chat) => total + (chat.lastUsage ? (pick(chat.lastUsage) ?? 0) : 0), 0);
  const input = sum((usage) => usage.inputTokens);
  const output = sum((usage) => usage.outputTokens);
  const cost = sum((usage) => usage.totalCostUsd);
  const working = list.filter((chat) => chat.status === "running").length;
  const loading = chats.isLoading;
  return (
    <SettingsSection title={t("panel.usage.allChats")} info={t("panel.usage.allChatsInfo")}>
      <SettingsCard>
        <SettingsRow label={t("panel.usage.chats")} hint={loading ? t("panel.common.loading") : [t("panel.usage.open", { count: list.length }), working ? t("panel.usage.workingNow", { count: working }) : null].filter(Boolean).join(", ")} />
        <SettingsRow label={t("panel.usage.tokens")} hint={loading ? t("panel.common.loading") : t("panel.usage.tokenCounts", { input: input.toLocaleString(), output: output.toLocaleString() })} />
        <SettingsRow label={t("panel.usage.cost")} hint={loading ? t("panel.common.loading") : cost > 0 ? `$${cost.toFixed(2)}` : t("panel.usage.notReported")} />
      </SettingsCard>
    </SettingsSection>
  );
}
