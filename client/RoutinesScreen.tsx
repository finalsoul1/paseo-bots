import type { PluginOpenScreenInput, PluginScreenProps } from "@getpaseo/plugin/client";
import { useRpc } from "@getpaseo/plugin/client";
import { ScrollView, SettingsCard, SettingsInput, SettingsRow, SettingsSection, SettingsSelect, type SettingsInputHandle } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { EMPTY_LIBRARY, pushHistory, type Bot } from "../shared/bot";
import { mergeRoutineEdits } from "../shared/routine-edit";
import { routineStatusRpc } from "../shared/rpc";
import { AvatarTheme } from "./Avatar";
import { errorText, nativeTokens } from "./native";
import { RoutinesSection } from "./panel/RoutinesSection";
import { MenuProvider } from "./ui/Menu";
import { useBotSettings } from "./useBotSettings";
import { useT } from "./i18n";
import { PAGE_STYLE } from "./library/parts";

export function RoutinesScreen(props: PluginScreenProps & { openScreen(input: PluginOpenScreenInput): void }) {
  return <MenuProvider colors={props.theme.colors} compact={props.layout.compact}><AvatarTheme dark={nativeTokens(props.theme.colors).dark}><RoutinesContent {...props} /></AvatarTheme></MenuProvider>;
}

function RoutinesContent({ theme, host, openScreen, params }: PluginScreenProps & { openScreen(input: PluginOpenScreenInput): void }) {
  const colors = theme.colors;
  const t = useT();
  const { settings, commit } = useBotSettings();
  const inspect = useRpc(routineStatusRpc);
  const status = useQuery({ queryKey: ["paseo-bots", "routines"], queryFn: () => inspect({}), refetchInterval: 15_000 });
  const [selected, setSelected] = useState(params.botId ?? "");
  const [query, setQuery] = useState("");
  const searchInput = useRef<SettingsInputHandle>(null);
  const pending = useRef<Promise<boolean>>(Promise.resolve(true));
  useEffect(() => { setSelected(params.botId ?? ""); setQuery(""); }, [params.botId]);
  useEffect(() => { if (searchInput.current && searchInput.current.getText() !== query) searchInput.current.replaceText(query); }, [query]);
  if (settings.status !== "ready") return <SettingsRow label={t("app.routines.title")} hint={settings.status === "loading" ? t("app.routines.loading") : undefined} error={settings.status === "loading" ? undefined : t("app.routines.loadFailed")} />;
  const bots = settings.values.bots.filter((bot) => !bot.archived && !bot.hostId);
  const search = query.trim().toLocaleLowerCase();
  const matches = bots.filter((bot) => !search || [bot.name, ...bot.routines.map((routine) => `${routine.name} ${routine.prompt}`)].join(" ").toLocaleLowerCase().includes(search));
  const bot = matches.find((bot) => bot.id === selected) ?? matches[0];
  const routines = bots.flatMap((bot) => bot.routines);
  const routineIds = new Set(routines.map((routine) => routine.id));
  const running = Object.entries(status.data?.routines ?? {}).filter(([id]) => routineIds.has(id)).reduce((sum, [, record]) => sum + record.runs.filter((run) => run.status === "running").length, 0);
  const patch = (patch: Partial<Bot>) => {
    if (!bot) return;
    pending.current = commit((current) => {
      const saved = current.bots.find((entry) => entry.id === bot.id);
      if (!saved) return current;
      const routines = patch.routines ? mergeRoutineEdits(saved.routines, bot.routines, patch.routines) : saved.routines;
      return { ...current, bots: current.bots.map((entry) => entry.id === bot.id ? { ...entry, ...patch, routines, updatedAt: new Date().toISOString() } : entry), history: pushHistory(current.history, saved) };
    });
  };
  return <ScrollView style={{ flex: 1, backgroundColor: colors.surface0 }} contentContainerStyle={PAGE_STYLE}>
    <SettingsSection title={t("app.routines.sectionTitle")} info={t("app.routines.sectionInfo", { host: host.label })}>
      <SettingsCard>
        <SettingsRow label={t("app.routines.overview")} hint={t("app.routines.overviewHint", { total: routines.length, enabled: routines.filter((routine) => routine.enabled).length, running })} />
        {status.error || status.data?.error ? <SettingsRow label={t("app.routines.scheduler")} error={status.data?.error ?? errorText(status.error)} /> : null}
        <SettingsInput ref={searchInput} label={t("app.routines.find")} initialValue={query} onChangeText={setQuery} placeholder={t("app.routines.findPlaceholder")} />
        {matches.length ? <SettingsSelect label={t("app.routines.bot")} value={bot?.id ?? ""} options={matches.map((entry) => ({ label: t("app.routines.botOption", { name: entry.name, count: entry.routines.length }), value: entry.id }))} onValueChange={setSelected} /> : <SettingsRow label={bots.length ? t("app.routines.noMatches") : t("app.routines.noBots")} hint={bots.length ? t("app.routines.noMatchesHint") : t("app.routines.noBotsHint")} />}
      </SettingsCard>
    </SettingsSection>
    {bot ? <RoutinesSection key={bot.id} colors={colors} bot={bot} localHost={host} history={settings.values.history} library={settings.values.library ?? EMPTY_LIBRARY} groups={settings.values.groups ?? []} onPatch={patch} flush={async () => { if (!await pending.current) throw new Error(t("app.routines.saveFailed")); }} onRestore={() => {}} onSetup={() => {}} onOpenChat={(chatId) => openScreen({ screenId: "bot-chat", params: { botId: bot.id, chatId, title: bot.name } })} /> : null}
  </ScrollView>;
}
