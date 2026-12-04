import { useHosts, useRpc } from "@getpaseo/plugin/client";
import { Modal, SettingsAction, SettingsCard, SettingsRow, SettingsSection, SettingsSelect, useToast } from "@getpaseo/plugin/client/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { APPS_MCP_NAME } from "../../shared/apps";
import { botMcpServers, toolGrants } from "../../shared/bot";
import { TOOLS_MCP_NAME } from "../../shared/bot-tools";
import { commandListRpc, commandRemoveRpc } from "../../shared/rpc";
import { useAgentProfiles, useBotHost, useHostWorkspaces, usePaseoTools, useProviders } from "../data";
import { errorText } from "../native";
import type { PanelProps } from "./BotPanel";
import { AdvancedToggle, CardNote, DrillRow, InputField, SectionMeta, StatusBadge, TextAreaField } from "./controls";
import { AppsPicker } from "./AppsPicker";
import { LibraryPicker } from "./LibraryPicker";
import { useT } from "../i18n";

const MANAGED = "__managed__";
const ABSOLUTE_PATH = /^(\/|~(\/|$)|[A-Za-z]:[\\/]|\\\\)/;

// ---------------------------------------------------------------- access

export function AccessSection(props: PanelProps) {
  const t = useT();
  const { colors, bot, localHost, onPatch } = props;
  // A folder or grants already set count as in use, so they show.
  const [advanced, setAdvanced] = useState(bot.cwd !== null || bot.alwaysAllow.length > 0);
  return (
    <>
      <PaseoToolsSection colors={colors} bot={bot} localHost={localHost} />
      <LibraryPicker {...props} kind="mcp" title={t("panel.agent.mcpServers")} info={t("panel.agent.mcpInfo")} />
      <AppsPicker colors={colors} bot={bot} localHost={localHost} onPatch={onPatch} />
      <AdvancedToggle colors={colors} open={advanced} onToggle={() => setAdvanced(!advanced)} />
      {advanced ? (
        <>
          <FolderSection {...props} />
          <GrantsSection {...props} />
        </>
      ) : null}
    </>
  );
}

function FolderSection({ colors, bot, localHost, onPatch }: PanelProps) {
  const t = useT();
  const host = useBotHost(bot.hostId, localHost);
  const workspaces = useHostWorkspaces(host);
  const [pathText, setPathText] = useState(bot.cwd ?? "");
  // Picking a folder from the list rewrites the path field; remounting resets its text.
  const [pathKey, setPathKey] = useState(0);
  const options = [
    ...(host.isLocal ? [{ label: t("panel.agent.shared"), value: MANAGED }] : []),
    ...(workspaces.data ?? []).map((workspace) => ({ label: workspace.label, value: workspace.directory })),
  ];
  // A value that isn't one of the options is shown as is (SettingsSelect displays the raw value).
  const folderValue = bot.cwd === null ? (host.isLocal ? MANAGED : t("panel.agent.chooseFolder")) : options.some((option) => option.value === bot.cwd) ? bot.cwd : t("panel.common.custom");
  const pathError = pathText.trim() && !ABSOLUTE_PATH.test(pathText.trim()) ? t("panel.agent.absolutePath") : null;
  return (
    <SettingsSection title={t("panel.agent.workingFolder")} info={t("panel.agent.workingFolderInfo")}>
      <SettingsCard>
        <SettingsSelect
          label={t("panel.agent.folder")}
          value={folderValue}
          options={options}
          onValueChange={(next) => {
            const cwd = next === MANAGED ? null : next;
            onPatch({ cwd });
            setPathText(cwd ?? "");
            setPathKey((key) => key + 1);
          }}
        />
        <InputField
          colors={colors}
          key={pathKey}
          label={t("panel.agent.path")}
          hint={host.isLocal ? t("panel.agent.pathLocalHint") : t("panel.agent.pathRemoteHint")}
          error={pathError}
          initialValue={pathText}
          placeholder={host.isLocal ? t("panel.agent.pathPlaceholder") : "/Users/me/work"}
          onChangeText={(text) => {
            setPathText(text);
            const trimmed = text.trim();
            if (!trimmed) onPatch({ cwd: null });
            else if (ABSOLUTE_PATH.test(trimmed)) onPatch({ cwd: trimmed });
          }}
        />
      </SettingsCard>
    </SettingsSection>
  );
}

function GrantsSection({ colors, bot, library, localHost, onPatch }: PanelProps) {
  const t = useT();
  const host = useBotHost(bot.hostId, localHost);
  const [allowText, setAllowText] = useState(bot.alwaysAllow.join("\n"));
  const lines = allowText.split("\n").map((line) => line.trim()).filter(Boolean);
  const servers = botMcpServers(bot, library);
  const oauthNeedsProviderApproval = bot.provider !== "claude" && servers.some((server) => server.config.type !== "stdio" && server.config.oauth);
  // Only grants for the bot's own servers are sent; Paseo rejects the rest.
  const active = new Set([...servers.map((server) => server.name), ...(host.isLocal && bot.apps.length ? [APPS_MCP_NAME] : []), ...(host.isLocal ? [TOOLS_MCP_NAME] : [])]);
  const grants = toolGrants(lines).filter((grant) => active.has(grant.server));
  const ignored = lines.length - grants.length;
  return (
    <SettingsSection
      title={t("panel.agent.alwaysAllowed")}
      info={t("panel.agent.alwaysAllowedInfo")}
      trailing={<SectionMeta colors={colors} text={[t("panel.agent.validCount", { count: grants.length }), ignored ? t("panel.agent.ignoredCount", { count: ignored }) : null].filter(Boolean).join(" · ")} tone={ignored ? "warning" : undefined} />}
    >
      <SettingsCard>
        {oauthNeedsProviderApproval ? <SettingsRow label={t("panel.agent.oauthApprovals")} hint={t("panel.agent.oauthApprovalsHint")} /> : null}
        <TextAreaField
          colors={colors}
          monospace
          accessibilityLabel={t("panel.agent.alwaysAllowedTools")}
          value={allowText}
          onChangeText={(text) => {
            setAllowText(text);
            onPatch({ alwaysAllow: text.split("\n").map((line) => line.trim()).filter(Boolean) });
          }}
          autoCapitalize="none"
          autoCorrect={false}
          minHeight={72}
          placeholder={"gmail/search_threads\nfetch/fetch"}
        />
      </SettingsCard>
    </SettingsSection>
  );
}

/**
 * Paseo adds its own tools (other agents, workspaces, terminals, schedules, the
 * browser) to every agent it starts, bots included. Whether it does is a host
 * setting, so this shows it and can turn it back on.
 */
function PaseoToolsSection({ colors, bot, localHost }: Pick<PanelProps, "colors" | "bot" | "localHost">) {
  const t = useT();
  const host = useBotHost(bot.hostId, localHost);
  const tools = usePaseoTools(host, bot.provider);
  const [busy, setBusy] = useState(false);
  const state = tools.state;
  const label = !state ? (tools.loading ? t("panel.agent.checking") : t("panel.agent.cantReadHost")) : state.on ? t("panel.agent.includedEveryChat") : t("panel.agent.turnedOff");
  const hint = !state
    ? null
    : state.on
      ? t("panel.agent.paseoToolsList")
      : state.reason === "provider"
        ? t("panel.agent.offForProvider", { provider: bot.provider, host: host.label })
        : state.reason === "host"
          ? t("panel.agent.offForHost", { host: host.label })
          : t("panel.agent.mcpOff", { host: host.label });
  return (
    <SettingsSection title={t("panel.agent.paseoTools")} info={t("panel.agent.paseoToolsInfo")}>
      <SettingsCard>
        {state && !state.on && state.reason !== "mcp" ? (
          <SettingsAction
            label={label}
            hint={hint ?? undefined}
            actionLabel={busy ? t("panel.agent.turningOn") : t("panel.agent.turnOn")}
            disabled={busy}
            onPress={() => {
              setBusy(true);
              void tools.turnOn().finally(() => setBusy(false));
            }}
          />
        ) : (
          <SettingsRow label={label} hint={hint ?? undefined}>
            {state?.on ? <StatusBadge colors={colors} label={t("panel.agent.on")} variant="success" /> : null}
          </SettingsRow>
        )}
      </SettingsCard>
    </SettingsSection>
  );
}

// ---------------------------------------------------------------- model

export function ModelSection({ colors, bot, localHost, onPatch }: PanelProps) {
  const t = useT();
  const host = useBotHost(bot.hostId, localHost);
  const hosts = useHosts();
  const providers = useProviders(host);
  const profiles = useAgentProfiles(host);
  const provider = providers.data?.find((entry) => entry.provider === bot.provider);
  const models = (provider?.models ?? []).filter((model) => model.isSelectable !== false);
  const model = models.find((entry) => entry.id === bot.model);
  const thinking = model?.thinkingOptions ?? models.find((entry) => entry.isDefault)?.thinkingOptions ?? [];
  const profile = (profiles.data ?? []).find((entry) => entry.provider === bot.provider && (entry.model ?? null) === bot.model);
  const providerPlaceholder = providers.isLoading ? t("panel.common.loading") : t("panel.agent.chooseProvider");
  // Another host counts as in use, so it shows.
  const [advanced, setAdvanced] = useState(bot.hostId !== null);

  return (
    <>
      <SettingsSection title={t("panel.agent.agent")} info={t("panel.agent.agentInfo")}>
        <SettingsCard>
          <SettingsSelect
            label={t("panel.agent.provider")}
            value={bot.provider || providerPlaceholder}
            disabled={providers.isLoading}
            options={(providers.data ?? []).map((entry) => ({ label: (entry.label ?? entry.provider) + (entry.status === "ready" ? "" : ` (${entry.status})`), value: entry.provider }))}
            onValueChange={(value) => {
              const entry = providers.data?.find((candidate) => candidate.provider === value);
              onPatch({ provider: value, model: null, modeId: entry?.defaultModeId ?? null, thinkingOptionId: null });
            }}
          />
          <SettingsSelect
            label={t("panel.agent.model")}
            value={provider ? (bot.model ?? "") : t("panel.agent.chooseProviderFirst")}
            disabled={!provider}
            options={provider ? [{ label: t("panel.common.default"), value: "" }, ...models.map((entry) => ({ label: entry.label, value: entry.id }))] : []}
            onValueChange={(value) => onPatch({ model: value || null, thinkingOptionId: null })}
          />
          {thinking.length > 0 ? (
            <SettingsSelect
              label={t("panel.agent.thinking")}
              value={bot.thinkingOptionId ?? ""}
              options={[{ label: t("panel.common.default"), value: "" }, ...thinking.map((option) => ({ label: option.label, value: option.id }))]}
              onValueChange={(value) => onPatch({ thinkingOptionId: value || null })}
            />
          ) : null}
        </SettingsCard>
      </SettingsSection>
  
      <AdvancedToggle colors={colors} open={advanced} onToggle={() => setAdvanced(!advanced)} />
      {advanced ? (
        <SettingsSection title={t("panel.agent.whereItRuns")} info={t("panel.agent.whereItRunsInfo")}>
          <SettingsCard>
            <SettingsSelect
              label={t("panel.agent.host")}
              hint={host.isLocal ? t("panel.agent.thisHost") : undefined}
              error={host.online ? null : t("panel.agent.hostOffline", { host: host.label })}
              value={bot.hostId ?? ""}
              options={[
                { label: localHost.label, value: "" },
                ...hosts
                  .filter((entry) => entry.serverId !== localHost.id)
                  .map((entry) => ({ label: `${entry.label}${entry.status === "online" ? "" : ` (${entry.status})`}`, value: entry.serverId })),
              ]}
              onValueChange={(value) => onPatch({ hostId: value || null, provider: "", model: null, modeId: null, thinkingOptionId: null, cwd: value ? bot.cwd : null })}
            />
            {(profiles.data ?? []).length > 0 ? (
              <SettingsSelect
                label={t("panel.agent.agentProfile")}
                hint={t("panel.agent.agentProfileHint")}
                value={profile?.id ?? t("panel.common.custom")}
                options={profiles.data!.map((entry) => ({ label: entry.name, value: entry.id }))}
                onValueChange={(id) => {
                  const chosen = profiles.data?.find((entry) => entry.id === id);
                  if (chosen) onPatch({ provider: chosen.provider, model: chosen.model ?? null, modeId: chosen.modeId ?? null, thinkingOptionId: chosen.thinkingOptionId ?? null });
                }}
              />
            ) : null}
          </SettingsCard>
        </SettingsSection>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------- permissions

export function PermissionsSection({ colors, bot, localHost, onPatch }: PanelProps) {
  const t = useT();
  const host = useBotHost(bot.hostId, localHost);
  const providers = useProviders(host);
  const provider = providers.data?.find((entry) => entry.provider === bot.provider);
  const modes = provider?.modes ?? [];
  const current = modes.find((mode) => mode.id === (bot.modeId ?? provider?.defaultModeId));
  return (
    <>
      <SettingsSection title={t("panel.agent.approval")} info={t("panel.agent.approvalInfo")}>
        <SettingsCard>
          <SettingsSelect
            label={t("panel.agent.mode")}
            hint={provider ? (current?.description ? `${current.label}: ${current.description}` : undefined) : t("panel.agent.pickProviderForModes")}
            value={provider ? (bot.modeId ?? "") : t("panel.agent.chooseProviderFirst")}
            disabled={!provider}
            options={provider ? [{ label: t("panel.common.default"), value: "" }, ...modes.map((mode) => ({ label: mode.label, value: mode.id }))] : []}
            onValueChange={(value) => onPatch({ modeId: value || null })}
          />
        </SettingsCard>
      </SettingsSection>
      {host.isLocal ? (
        <SettingsSection title={t("panel.agent.otherBots")} info={t("panel.agent.otherBotsInfo")}>
          <SettingsCard>
            <SettingsSelect
              label={t("panel.agent.contactOtherBots")}
              hint={bot.contactBots === "ask" ? t("panel.agent.contactAskHint") : bot.contactBots === "allow" ? t("panel.agent.contactAllowHint") : t("panel.agent.contactOffHint")}
              value={bot.contactBots}
              options={[
                { label: t("panel.agent.askFirst"), value: "ask" },
                { label: t("panel.agent.allowed"), value: "allow" },
                { label: t("panel.agent.off"), value: "off" },
              ]}
              onValueChange={(contactBots) => onPatch({ contactBots })}
            />
          </SettingsCard>
        </SettingsSection>
      ) : null}
      {host.isLocal ? <AllowedCommands colors={colors} bot={bot} /> : null}
    </>
  );
}

/** OpenMausBot's saved commands: each is one exact command in one folder, added from its approval card. */
function AllowedCommands({ colors, bot }: Pick<PanelProps, "colors" | "bot">) {
  const t = useT();
  const list = useRpc(commandListRpc);
  const remove = useRpc(commandRemoveRpc);
  const toast = useToast();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const key = ["paseo-bots", "commands", bot.id];
  const rules = useQuery({ queryKey: key, queryFn: () => list({ botId: bot.id }) });
  const items = rules.data?.rules ?? [];
  return (
    <SettingsSection title={t("panel.agent.commands")} info={t("panel.agent.commandsInfo")}>
      <SettingsCard>
        <DrillRow colors={colors} label={t("panel.agent.allowedCommands")} hint={rules.isLoading ? t("panel.common.loading") : items.length ? t("panel.agent.commandCount", { count: items.length }) : t("panel.common.noneYet")} onPress={() => setOpen(true)} />
      </SettingsCard>
      {open ? (
        <Modal title={t("panel.agent.allowedCommands")} open onOpenChange={(next) => !next && setOpen(false)}>
          <Modal.Content>
            <SettingsCard>
              {items.length === 0 ? <CardNote colors={colors} text={t("panel.agent.noCommands")} /> : null}
              {items.map((rule) => (
                <SettingsAction
                  key={rule.id}
                  label={rule.command}
                  hint={rule.cwd}
                  actionLabel={t("panel.common.remove")}
                  onPress={() =>
                    void remove({ botId: bot.id, id: rule.id })
                      .then(() => queryClient.invalidateQueries({ queryKey: key }))
                      .catch((error: unknown) => toast.error(errorText(error)))
                  }
                />
              ))}
            </SettingsCard>
          </Modal.Content>
        </Modal>
      ) : null}
    </SettingsSection>
  );
}
