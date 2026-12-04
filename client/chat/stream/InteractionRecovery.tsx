import { useRpc } from "@getpaseo/plugin/client";
import { SettingsAction, SettingsCard, SettingsRow } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { interactionGetRpc } from "../../../shared/interaction";
import { errorText } from "../../native";
import { useT } from "../../i18n";

/** A durable tool receipt repairs the native row after the provider rebuilds history. */
export function InteractionRecovery({ id, agentId }: { id: string; agentId: string }) {
  const t = useT();
  const get = useRpc(interactionGetRpc);
  const query = useQuery({ queryKey: ["paseo-bots", "interaction-recovery", agentId, id], queryFn: () => get({ id, agentId, restore: true }), retry: false });
  if (query.isError) return <SettingsCard><SettingsAction label={t("chat.interaction.interactiveCard")} error={errorText(query.error)} actionLabel={t("chat.interaction.retry")} onPress={() => void query.refetch()} /></SettingsCard>;
  if (query.isSuccess && !query.data.interaction) return <SettingsCard><SettingsRow label={t("chat.interaction.interactiveCard")} hint={t("chat.interaction.savedCardGone")} /></SettingsCard>;
  // The authoritative appended row renders the actual card, once only.
  return null;
}
