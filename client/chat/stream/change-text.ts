import type { Change } from "../../../shared/changes";
import { describeSchedule, scheduleFrom } from "../../../shared/routines";
import { BOT_TEMPLATES } from "../../../shared/templates";
import type { Key, Translate } from "../../i18n";
import { scheduleText } from "../../i18n/format";

// The card's wording in the app's language. shared/changes.ts keeps the English
// describeChange and changeWarnings; the English messages here match them.

type BotChange = Extract<Change, { type: "create_bot" | "update_bot" }>;
type DefaultsChange = Extract<Change, { type: "set_defaults" }>;
type AppEntry = NonNullable<Extract<Change, { type: "create_bot" }>["apps"]>[number];
type ScheduleValue = Extract<Change, { type: "add_routine" }>["schedule"];

const list = (items: readonly string[]) => items.join(", ");
const oneLine = (text: string) => text.replace(/\s*\n\s*/g, " ").trim();

function appText(t: Translate, entry: AppEntry): string {
  const tools = !entry.tools || entry.tools === "all" ? "" : entry.tools === "read" ? t("chat.changes.readOnlyTools") : ` (${list(entry.tools)})`;
  return `${entry.app}${tools}${entry.account ? t("chat.changes.withOneAccount") : ""}`;
}

function agentText(t: Translate, fields: BotChange | DefaultsChange): string[] {
  const parts: string[] = [];
  if (fields.provider !== undefined) parts.push(t("chat.changes.provider", { provider: fields.provider }));
  if (fields.model !== undefined) parts.push(fields.model ? t("chat.changes.model", { model: fields.model }) : t("chat.changes.defaultModel"));
  if (fields.mode !== undefined) parts.push(fields.mode ? t("chat.changes.mode", { mode: fields.mode }) : t("chat.changes.defaultMode"));
  if (fields.thinking !== undefined) parts.push(fields.thinking ? t("chat.changes.thinking", { thinking: fields.thinking }) : t("chat.changes.defaultThinking"));
  return parts;
}

function fieldsText(t: Translate, fields: BotChange): string[] {
  const parts: string[] = [];
  if (fields.title !== undefined) parts.push(t("chat.changes.title", { title: oneLine(fields.title) }));
  if (fields.description !== undefined) parts.push(t("chat.changes.newBlurb"));
  if (fields.instructions !== undefined) parts.push(t("chat.changes.newInstructions"));
  parts.push(...agentText(t, fields));
  if (fields.contact_bots !== undefined) parts.push(t(({ ask: "chat.changes.contactAsk", allow: "chat.changes.contactAllow", off: "chat.changes.contactOff" } as const)[fields.contact_bots]));
  if (fields.avatar) parts.push(fields.avatar.image_url ? t("chat.changes.picture") : fields.avatar.image_url === null ? t("chat.changes.pixelFaceBack") : t("chat.changes.differentFace"));
  if (fields.working_folder !== undefined) parts.push(fields.working_folder ? t("chat.changes.workingFolder", { folder: fields.working_folder }) : t("chat.changes.ownWorkingFolder"));
  if (fields.pinned !== undefined) parts.push(fields.pinned ? t("chat.changes.pinned") : t("chat.changes.unpinned"));
  return parts;
}

function scheduleLine(t: Translate, input: ScheduleValue): string {
  try {
    return describeSchedule(scheduleFrom(input, new Date()), scheduleText(t));
  } catch {
    return input.type;
  }
}

function roleTitle(t: Translate, role: string): string {
  const key = `app.templates.${role}.title` as Key;
  const text = t(key);
  return text === key ? (BOT_TEMPLATES.find((template) => template.id === role)?.title ?? role) : text;
}

const headed = (head: string, parts: readonly string[]) => `**${head}**${parts.length ? `: ${parts.join("; ")}` : ""}`;

/** One Markdown line for the card, as the user reads the change. */
export function describeChange(t: Translate, change: Change): string {
  switch (change.type) {
    case "create_bot":
      return headed(t("chat.changes.newBot", { name: oneLine(change.name) }), [
        ...(change.role ? [t("chat.changes.startsAs", { role: roleTitle(t, change.role) })] : []),
        ...fieldsText(t, change),
        ...(change.skills?.length ? [t("chat.changes.skills", { list: list(change.skills) })] : []),
        ...(change.mcp_servers?.length ? [t("chat.changes.mcpServers", { list: list(change.mcp_servers) })] : []),
        ...(change.apps?.length ? [t("chat.changes.apps", { list: list(change.apps.map((entry) => appText(t, entry))) })] : []),
        ...(change.playbooks?.length ? [t("chat.changes.playbooks", { list: list(change.playbooks.map((playbook) => playbook.name)) })] : []),
      ]);
    case "update_bot": {
      const parts = [
        ...(change.name !== undefined ? [t("chat.changes.renamedTo", { name: oneLine(change.name) })] : []),
        ...fieldsText(t, change),
        ...(change.archived !== undefined ? [change.archived ? t("chat.changes.archived") : t("chat.changes.unarchived")] : []),
        ...(change.add_skills?.length ? [t("chat.changes.turnsOnSkills", { list: list(change.add_skills) })] : []),
        ...(change.remove_skills?.length ? [t("chat.changes.turnsOffSkills", { list: list(change.remove_skills) })] : []),
        ...(change.add_mcp_servers?.length ? [t("chat.changes.turnsOnMcpServers", { list: list(change.add_mcp_servers) })] : []),
        ...(change.remove_mcp_servers?.length ? [t("chat.changes.turnsOffMcpServers", { list: list(change.remove_mcp_servers) })] : []),
        ...(change.add_apps?.length ? [t("chat.changes.mayUse", { list: list(change.add_apps.map((entry) => appText(t, entry))) })] : []),
        ...(change.remove_apps?.length ? [t("chat.changes.noLongerUses", { list: list(change.remove_apps) })] : []),
        ...(change.allow_tools?.length ? [t("chat.changes.usesWithoutAsking", { list: list(change.allow_tools) })] : []),
        ...(change.disallow_tools?.length ? [t("chat.changes.asksAgainBefore", { list: list(change.disallow_tools) })] : []),
        ...(change.add_playbooks?.length ? [t("chat.changes.playbooks", { list: list(change.add_playbooks.map((playbook) => playbook.name)) })] : []),
        ...(change.remove_playbooks?.length ? [t("chat.changes.removesPlaybooks", { list: list(change.remove_playbooks) })] : []),
      ];
      return `**${change.bot}**: ${parts.join("; ") || t("chat.changes.noChanges")}`;
    }
    case "delete_bot":
      return t("chat.changes.deleteBot", { bot: change.bot });
    case "add_routine":
      return `**${change.bot}**: ${t("chat.changes.addRoutine", { name: change.name, schedule: scheduleLine(t, change.schedule) })}`;
    case "update_routine": {
      const parts = [
        ...(change.name !== undefined ? [t("chat.changes.renamedToQuoted", { name: change.name })] : []),
        ...(change.instructions !== undefined ? [t("chat.changes.newInstructions")] : []),
        ...(change.schedule ? [scheduleLine(t, change.schedule)] : []),
        ...(change.enabled !== undefined ? [change.enabled ? t("chat.changes.resumed") : t("chat.changes.paused")] : []),
      ];
      return `**${change.bot}**: ${t("chat.changes.routine", { routine: change.routine, changes: parts.join("; ") || t("chat.changes.unchanged") })}`;
    }
    case "delete_routine":
      return `**${change.bot}**: ${t("chat.changes.deleteRoutine", { routine: change.routine })}`;
    case "create_team": {
      const members = (change.members ?? []).filter((member) => member !== change.lead);
      return headed(t("chat.changes.newTeam", { name: oneLine(change.name) }), [
        ...(change.lead ? [t("chat.changes.ledBy", { lead: change.lead })] : []),
        ...(members.length ? [t("chat.changes.withMembers", { list: list(members) })] : []),
        ...(change.instructions?.trim() ? [t("chat.changes.sharedInstructions")] : []),
      ]);
    }
    case "update_team": {
      const parts = [
        ...(change.name !== undefined ? [t("chat.changes.renamedTo", { name: oneLine(change.name) })] : []),
        ...(change.lead !== undefined ? [change.lead ? t("chat.changes.ledBy", { lead: change.lead }) : t("chat.changes.noChief")] : []),
        ...(change.add_members?.length ? [t("chat.changes.addsMembers", { list: list(change.add_members) })] : []),
        ...(change.remove_members?.length ? [t("chat.changes.removesMembers", { list: list(change.remove_members) })] : []),
        ...(change.instructions !== undefined ? [t("chat.changes.newSharedInstructions")] : []),
        ...(change.logo ? [t("chat.changes.newLogo")] : []),
      ];
      return `**${t("chat.changes.teamHead", { team: change.team })}**: ${parts.join("; ") || t("chat.changes.noChanges")}`;
    }
    case "delete_team":
      return t("chat.changes.deleteTeam", { team: change.team });
    case "set_skill":
      return t(change.enabled ? "chat.changes.skillOn" : "chat.changes.skillOff", { skill: change.skill });
    case "add_mcp_server": {
      const how = change.command ? t("chat.changes.mcpRuns", { command: [change.command, ...(change.args ?? [])].join(" ") }) : t("chat.changes.mcpConnects", { url: change.url ?? "" });
      return t("chat.changes.newMcpServer", { name: change.name, how });
    }
    case "set_mcp_server":
      return t(change.enabled ? "chat.changes.mcpServerOn" : "chat.changes.mcpServerOff", { server: change.server });
    case "remove_mcp_server":
      return t("chat.changes.removeMcpServer", { server: change.server });
    case "set_defaults": {
      const parts = [...agentText(t, change), ...(change.contact_bots ? [t("chat.changes.contactBots", { value: change.contact_bots })] : [])];
      return t("chat.changes.defaults", { changes: parts.join("; ") || t("chat.changes.sameDefaults") });
    }
    case "save_preset":
      return t("chat.changes.savePreset", { bot: change.bot });
    case "delete_preset":
      return t("chat.changes.deletePreset", { preset: change.preset });
  }
}

/** What deserves a second look before applying: more access, and anything deleted. */
export function changeWarnings(t: Translate, changes: readonly Change[]): string[] {
  const warnings: string[] = [];
  for (const change of changes) {
    const who = change.type === "create_bot" ? change.name : "bot" in change ? change.bot : "";
    if ((change.type === "create_bot" || change.type === "update_bot") && change.mode) warnings.push(t("chat.changes.warnMode", { who, mode: change.mode }));
    if ((change.type === "create_bot" || change.type === "update_bot") && change.contact_bots === "allow") warnings.push(t("chat.changes.warnContact", { who }));
    if (change.type === "update_bot" && change.allow_tools?.length) warnings.push(t("chat.changes.warnTools", { who, list: list(change.allow_tools) }));
    const apps = change.type === "create_bot" ? change.apps : change.type === "update_bot" ? change.add_apps : undefined;
    if (apps?.length) warnings.push(t("chat.changes.warnApps", { who, list: list(apps.map((entry) => entry.app)) }));
    if ((change.type === "create_bot" || change.type === "update_bot") && change.working_folder) warnings.push(t("chat.changes.warnFolder", { who, folder: change.working_folder }));
    if (change.type === "add_mcp_server" && change.command) warnings.push(t("chat.changes.warnMcpProgram", { name: change.name }));
    if (change.type === "delete_bot") warnings.push(t("chat.changes.warnDeleteBot", { bot: change.bot }));
    if (change.type === "delete_team") warnings.push(t("chat.changes.warnDeleteTeam", { team: change.team }));
    if (change.type === "remove_mcp_server") warnings.push(t("chat.changes.warnRemoveMcpServer", { server: change.server }));
  }
  return warnings;
}
