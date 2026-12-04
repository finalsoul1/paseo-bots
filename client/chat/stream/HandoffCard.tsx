import type { PluginTheme } from "@getpaseo/plugin";
import { useRpc, useSettings } from "@getpaseo/plugin/client";
import { Markdown, SettingsAction, SettingsCard, SettingsRow, SettingsSection } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { View } from "react-native";
import { botSettings } from "../../../shared/bot";
import { handoffStatusRpc, type HandoffCard as Card, type HandoffStatus } from "../../../shared/handoff";
import { errorText } from "../../native";
import { useT, type Key } from "../../i18n";

const STATUS: Record<HandoffStatus["state"], Key> = { running: "chat.handoff.working", permission: "chat.handoff.needsApproval", error: "chat.handoff.failed", finished: "chat.handoff.answered", archived: "chat.handoff.archived" };

export function HandoffCard({ card, onOpenChat }: { colors: PluginTheme["colors"]; compact: boolean; card: Card; onOpenChat?(botId: string, chatId: string): void }) {
  const t = useT();
  const get = useRpc(handoffStatusRpc);
  const settings = useSettings(botSettings);
  const bot = settings.status === "ready" ? settings.values.bots.find((entry) => entry.id === card.targetBotId) : null;
  const query = useQuery({
    queryKey: ["paseo-bots", "handoff", card.requesterAgentId, card.targetAgentId],
    queryFn: () => get({ requesterAgentId: card.requesterAgentId, targetAgentId: card.targetAgentId }),
    refetchInterval: (state) => {
      if (state.state.data?.status === null) return false;
      const current = state.state.data?.status?.state ?? card.status.state;
      return current === "running" || current === "permission" ? 3000 : false;
    },
  });
  const missing = query.isSuccess && query.data.status === null;
  const state = query.data?.status ?? card.status;
  const status = t(STATUS[state.state]);
  return (
    <SettingsSection title={t("chat.handoff.asked", { bot: bot?.name ?? card.targetName })} info={card.request}>
      <SettingsCard>
        <SettingsRow label={t("chat.handoff.status")} hint={missing ? t("chat.handoff.unavailable") : query.isError ? t("chat.handoff.statusUnavailable") : state.state === "finished" && !state.reply.trim() ? t("chat.handoff.finished") : status} />
        {state.reply ? <View style={{ padding: 16 }}><Markdown>{state.reply}</Markdown></View> : !missing && !query.isError ? <SettingsRow label={t("chat.handoff.latestReply")} hint={state.state === "permission" ? t("chat.handoff.hintPermission") : state.state === "running" ? t("chat.handoff.hintRunning") : state.state === "finished" ? t("chat.handoff.hintFinished") : state.state === "archived" ? t("chat.handoff.hintArchived") : t("chat.handoff.hintStopped")} /> : null}
        {state.error || query.isError ? <SettingsRow label={t("chat.handoff.conversationError")} error={query.isError ? t("chat.handoff.checkFailed", { error: errorText(query.error) }) : state.error} /> : null}
        {missing ? <SettingsRow label={t("chat.handoff.conversationUnavailable")} hint={t("chat.handoff.conversationGone")} /> : null}
        {onOpenChat && !missing ? <SettingsAction label={state.state === "permission" ? t("chat.handoff.reviewPermission") : t("chat.handoff.botConversation")} actionLabel={state.state === "permission" ? t("chat.handoff.reviewRequest") : t("chat.handoff.openConversation")} onPress={() => onOpenChat(card.targetBotId, card.targetAgentId)} /> : null}
        {query.isError ? <SettingsAction label={t("chat.handoff.checkStatus")} actionLabel={t("chat.handoff.checkAgain")} onPress={() => void query.refetch()} /> : null}
      </SettingsCard>
    </SettingsSection>
  );
}
