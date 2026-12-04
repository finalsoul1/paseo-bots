import type { PluginTheme } from "@getpaseo/plugin";
import { useRpc } from "@getpaseo/plugin/client";
import { useToast } from "@getpaseo/plugin/client/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Text, View } from "react-native";
import type { Bot } from "../../../shared/bot";
import type { Proposal, ProposalDecision } from "../../../shared/proposals";
import { describeSchedule, upcomingRuns } from "../../../shared/routines";
import { proposalAcceptRpc, proposalDismissRpc, proposalGetRpc, proposalPrepareRpc } from "../../../shared/rpc";
import { scanSkillText, skillBody } from "../../../shared/skills";
import { skillQueryKey } from "../../library/SkillPage";
import { errorText } from "../../native";
import { Alert } from "../../panel/controls";
import { ui } from "../../typography";
import { useBotSettings } from "../../useBotSettings";
import { decideProposal } from "../proposal-decision";
import { changeWarnings, describeChange } from "./change-text";
import { PlanCard } from "./PlanCard";
import { CardButton } from "./ui";
import { t as translate, useT } from "../../i18n";
import { scheduleText } from "../../i18n/format";

type Colors = PluginTheme["colors"];

const proposalQueryKey = (id: string) => ["paseo-bots", "proposal", id];

const OUTCOME = { pending: "pending", accepted: "approved", dismissed: "rejected" } as const;

/**
 * Something a bot proposed with propose_skill (usually after /learn),
 * propose_routine or propose_changes, laid out like Paseo's plan card with the
 * actions under it. Skills are saved to Skills & Tools as reviewed and turned on
 * for the bot; routines are added to the bot and report back to this chat;
 * setup changes are applied together.
 */
export function ProposalCard({ colors, compact, proposalId }: { colors: Colors; compact: boolean; proposalId: string }) {
  const get = useRpc(proposalGetRpc);
  const accept = useRpc(proposalAcceptRpc);
  const prepare = useRpc(proposalPrepareRpc);
  const dismiss = useRpc(proposalDismissRpc);
  const queryClient = useQueryClient();
  const toast = useToast();
  const t = useT();
  const { settings, latest, commit } = useBotSettings();
  const decisionLock = useRef(false);
  const [busy, setBusy] = useState<"save" | "dismiss" | null>(null);
  const query = useQuery({
    queryKey: proposalQueryKey(proposalId),
    queryFn: () => get({ id: proposalId }),
    refetchInterval: ({ state }) => {
      const current = state.data?.proposal;
      if (current?.notification?.status === "waiting" || current?.notification?.status === "pending") return 3000;
      return current?.status === "pending" && settings.status === "ready" && settings.values.proposalDecisions?.some((entry) => entry.id === proposalId) ? 3000 : false;
    },
  });
  const proposal = query.data?.proposal;

  if (query.isPending) return null;
  if (!proposal) {
    return <Text style={{ marginVertical: 12, fontSize: ui(14), color: colors.foregroundMuted }}>{query.isError ? t("chat.proposal.loadFailed", { error: errorText(query.error) }) : t("chat.proposal.unavailable")}</Text>;
  }

  const values = settings.status === "ready" ? settings.values : null;
  const bot = values?.bots.find((entry) => entry.id === proposal.botId);
  const view =
    proposal.kind === "skill"
      ? skillView(proposal, bot, !!values?.library?.skills.some((skill) => skill.id === proposal.data.name))
      : proposal.kind === "routine"
        ? routineView(proposal, bot)
        : changesView(proposal);

  const decide = async (status: ProposalDecision) => {
    if (decisionLock.current) return;
    decisionLock.current = true;
    setBusy(status === "accepted" ? "save" : "dismiss");
    try {
      const saved = await decideProposal(proposal, status, {
        values: () => latest.current.status === "ready" ? latest.current.values : null,
        prepare,
        commit,
        complete: async (id, decision) => (await (decision === "accepted" ? accept({ id }) : dismiss({ id }))).proposal,
      });
      if (!saved) return;
      queryClient.setQueryData(proposalQueryKey(proposal.id), { proposal: saved });
      if (saved.kind === "skill" && saved.status === "accepted") void queryClient.invalidateQueries({ queryKey: skillQueryKey(saved.data.name) });
    } catch (error) {
      toast.error(t("chat.proposal.finishFailed", { error: errorText(error) }));
      void query.refetch();
    } finally {
      decisionLock.current = false;
      setBusy(null);
    }
  };
  const receipt = values?.proposalDecisions?.find((entry) => entry.id === proposal.id);

  const footer =
    proposal.status === "pending" ? (
      <>
        {!receipt && view.warnings.length ? <Alert colors={colors} variant="warning" title={t("chat.proposal.checkFirst")} description={view.warnings} /> : null}
        {(receipt ? [t("chat.proposal.decisionSavedFinish")] : view.notes).map((note) => (
          <Text key={note} style={{ fontSize: ui(14), color: colors.foregroundMuted }}>
            {note}
          </Text>
        ))}
        <View style={compact ? { gap: 8, marginTop: 4 } : { gap: 8, marginTop: 4, flexDirection: "row", flexWrap: "wrap", alignItems: "center" }}>
          {receipt ? <CardButton colors={colors} label={receipt.status === "accepted" ? t("chat.proposal.finishSaving") : t("chat.proposal.finishDismissal")} icon="RefreshCw" primary busy={!!busy || !values} spinning={!!busy} onPress={() => void decide(receipt.status)} /> : <>
            <CardButton colors={colors} label={t("chat.proposal.dismiss")} icon="X" busy={!!busy || !values} spinning={busy === "dismiss"} onPress={() => void decide("dismissed")} />
            <CardButton colors={colors} label={view.action} icon="Check" primary busy={!!busy || !values} spinning={busy === "save"} onPress={() => void decide("accepted")} />
          </>}
        </View>
      </>
    ) : proposal.notification && proposal.notification.status !== "sent" ? <>
      {proposal.notification.status === "waiting" ? <Text style={{ fontSize: ui(14), color: colors.foregroundMuted }}>{t("chat.proposal.decisionSavedWaiting")}</Text> : <Alert colors={colors} variant="warning" title={t("chat.proposal.decisionSaved")} description={proposal.notification.error ?? t("chat.proposal.notNotified")} />}
      {proposal.notification.status !== "unavailable" ? <CardButton colors={colors} label={t("chat.proposal.retryNotification")} icon="RefreshCw" busy={!!busy} spinning={!!busy} onPress={() => void decide(proposal.status === "accepted" ? "accepted" : "dismissed")} /> : null}
    </> : undefined;

  return <PlanCard colors={colors} title={view.titles[proposal.status]} description={view.description} text={view.text} outcome={OUTCOME[proposal.status]} footer={footer} />;
}

interface ProposalView {
  titles: Record<Proposal["status"], string>;
  description: string;
  text: string;
  warnings: string[];
  /** Lines above the buttons while it's pending. */
  notes: string[];
  action: string;
}

function skillView(proposal: Extract<Proposal, { kind: "skill" }>, bot: Bot | undefined, exists: boolean): ProposalView {
  const { name, description, text } = proposal.data;
  return {
    titles: { pending: exists ? translate("chat.proposal.skillUpdated", { name }) : translate("chat.proposal.skillNew", { name }), accepted: translate("chat.proposal.skillSaved", { name }), dismissed: translate("chat.proposal.skillDismissed", { name }) },
    description,
    text: skillBody(text),
    warnings: scanSkillText(text),
    notes: [exists ? bot ? translate("chat.proposal.skillReplaceFor", { name, bot: bot.name }) : translate("chat.proposal.skillReplace", { name }) : bot ? translate("chat.proposal.skillSaveFor", { bot: bot.name }) : translate("chat.proposal.skillSave")],
    action: exists ? translate("chat.proposal.updateSkill") : translate("chat.proposal.saveSkill"),
  };
}

function routineView(proposal: Extract<Proposal, { kind: "routine" }>, bot: Bot | undefined): ProposalView {
  const { name, prompt, schedule } = proposal.data;
  const now = new Date();
  const next = upcomingRuns(schedule, now, now, 3);
  const timing =
    schedule.kind === "webhook"
      ? translate("chat.proposal.webhookTiming")
      : next.length
        ? translate("chat.proposal.nextRuns", { count: next.length, list: next.map((at) => at.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })).join(" · ") })
        : translate("chat.proposal.noUpcoming");
  return {
    titles: { pending: translate("chat.proposal.routineNew", { name }), accepted: translate("chat.proposal.routineScheduled", { name }), dismissed: translate("chat.proposal.routineDismissed", { name }) },
    description: describeSchedule(schedule, scheduleText(translate)),
    text: prompt,
    warnings: [],
    notes: [timing, bot ? translate("chat.proposal.eachRunWith", { bot: bot.name }) : translate("chat.proposal.eachRun")],
    action: translate("chat.proposal.createRoutine"),
  };
}

function changesView(proposal: Extract<Proposal, { kind: "changes" }>): ProposalView {
  const { summary, changes } = proposal.data;
  return {
    titles: { pending: translate("chat.proposal.changesPending"), accepted: translate("chat.proposal.changesApplied"), dismissed: translate("chat.proposal.changesDismissed") },
    description: summary,
    text: changes.map((change) => `- ${describeChange(translate, change)}`).join("\n"),
    warnings: changeWarnings(translate, changes),
    notes: [translate("chat.proposal.applyChanges", { count: changes.length })],
    action: translate("chat.proposal.applyChangesAction"),
  };
}
