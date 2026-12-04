import type { PluginTheme } from "@getpaseo/plugin";
import { Modal, SettingsAction, SettingsCard, SettingsRow, SettingsSection, SettingsSelect, SettingsSwitch, useToast } from "@getpaseo/plugin/client/ui";
import { useState } from "react";
import { View } from "react-native";
import { randomSeed } from "../../shared/avatar";
import type { Bot, BotGroup, TeamLogo as Logo } from "../../shared/bot";
import { teamLogoOf, teamOf, type TeamDraft } from "../../shared/groups";
import { TeamLogo } from "../Avatar";
import { errorText, nativeTokens } from "../native";
import { Button, InputField, SheetActions, TextAreaField } from "../panel/controls";
import { ColourRow, pickPicture, PictureSource } from "../panel/picture";
import { canPickFiles } from "../web";
import { useT } from "../i18n";

type Colors = PluginTheme["colors"];

/**
 * A team's name, logo, members, Chief of Staff and shared instructions, as
 * OpenMausBot's team settings. A bot is on one team at most: adding it here
 * takes it off its other team.
 */
export function TeamSheet({
  colors,
  group,
  groups,
  bots,
  onClose,
  onSave,
  onDelete,
}: {
  colors: Colors;
  /** Null for a new team. */
  group: BotGroup | null;
  groups: readonly BotGroup[];
  bots: readonly Bot[];
  onClose(): void;
  onSave(team: TeamDraft): void;
  onDelete?: () => void;
}) {
  const toast = useToast();
  const t = useT();
  const [name, setName] = useState(group?.name ?? "");
  const [logo, setLogo] = useState<Logo>(() => (group ? teamLogoOf(group) : { seed: randomSeed(), palette: null, imageUrl: null }));
  const [memberIds, setMemberIds] = useState<string[]>(group ? [...new Set([...(group.leadId ? [group.leadId] : []), ...group.memberIds])] : []);
  const [leadId, setLeadId] = useState<string | null>(group?.leadId ?? null);
  const [instructions, setInstructions] = useState(group?.instructions ?? "");
  const live = bots.filter((bot) => !bot.archived);
  const members = live.filter((bot) => memberIds.includes(bot.id));
  const lead = leadId && memberIds.includes(leadId) ? leadId : null;

  const toggle = (botId: string, on: boolean) => setMemberIds((current) => (on ? [...current, botId] : current.filter((id) => id !== botId)));
  const patchLogo = (patch: Partial<Logo>) => setLogo((current) => ({ ...current, ...patch }));
  const upload = () =>
    void pickPicture()
      .then((imageUrl) => imageUrl && patchLogo({ imageUrl }))
      .catch((error: unknown) => toast.error(errorText(error)));

  return (
    <Modal title={group ? t("teams.sheet.editTeam") : t("teams.common.newTeam")} open onOpenChange={(open) => !open && onClose()}>
      <Modal.Content contentContainerStyle={{ gap: 0 }}>
        <View style={{ marginBottom: 24 }}>
          <SettingsCard>
            <InputField colors={colors} label={t("teams.sheet.name")} initialValue={name} placeholder={t("teams.sheet.namePlaceholder")} onChangeText={setName} />
          </SettingsCard>
        </View>
        <SettingsSection title={t("teams.sheet.logo")}>
          <SettingsCard>
            <SettingsRow label={t("teams.sheet.picture")} hint={logo.imageUrl?.startsWith("data:") ? t("teams.sheet.yourPicture") : logo.imageUrl ? t("teams.sheet.imageFromUrl") : t("teams.sheet.pixelArt")}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <TeamLogo group={{ id: group?.id ?? "", logo }} size={40} dark={nativeTokens(colors).dark} />
                <Button colors={colors} variant="outline" size="sm" label={t("teams.sheet.reroll")} onPress={() => patchLogo({ seed: randomSeed(), imageUrl: null })} />
              </View>
            </SettingsRow>
            {canPickFiles ? <SettingsAction label={t("teams.sheet.upload")} hint={t("teams.sheet.uploadHint")} actionLabel={t("teams.sheet.uploadAction")} onPress={upload} /> : null}
            <ColourRow colors={colors} value={logo.palette} onChange={(palette) => patchLogo({ palette })} />
            <PictureSource colors={colors} imageUrl={logo.imageUrl} hint={t("teams.sheet.logoUrlHint")} placeholder="https://example.com/logo.png" onChange={(imageUrl) => patchLogo({ imageUrl })} />
          </SettingsCard>
        </SettingsSection>
        <SettingsSection title={t("teams.sheet.members")} info={t("teams.sheet.membersInfo")}>
          <SettingsCard>
            {live.map((bot) => {
              const other = teamOf(bot.id, groups);
              const elsewhere = other && other.id !== group?.id ? other : null;
              return (
                <SettingsSwitch
                  key={bot.id}
                  label={bot.name}
                  hint={elsewhere ? t("teams.sheet.elsewhere", { team: elsewhere.name || t("teams.sheet.anotherTeam") }) : bot.title || undefined}
                  value={memberIds.includes(bot.id)}
                  onValueChange={(on) => toggle(bot.id, on)}
                />
              );
            })}
          </SettingsCard>
        </SettingsSection>
        <SettingsSection title={t("teams.sheet.chief")} info={t("teams.sheet.chiefInfo")}>
          <SettingsCard>
            <SettingsSelect
              label={t("teams.sheet.lead")}
              value={lead ?? ""}
              disabled={members.length === 0}
              options={[{ label: t("teams.sheet.none"), value: "" }, ...members.map((bot) => ({ label: bot.name, value: bot.id }))]}
              onValueChange={(value) => setLeadId(value || null)}
            />
          </SettingsCard>
        </SettingsSection>
        <SettingsSection title={t("teams.sheet.shared")} info={t("teams.sheet.sharedInfo")}>
          <SettingsCard>
            <TextAreaField colors={colors} accessibilityLabel={t("teams.sheet.shared")} value={instructions} onChangeText={setInstructions} minHeight={160} placeholder={t("teams.sheet.sharedPlaceholder")} />
          </SettingsCard>
        </SettingsSection>
        <SheetActions leading={onDelete ? <Button colors={colors} variant="ghost" label={t("teams.sheet.deleteTeam")} icon="Trash2" onPress={onDelete} /> : null}>
          <Button colors={colors} variant="ghost" label={t("teams.sheet.cancel")} onPress={onClose} />
          <Button
            colors={colors}
            variant="default"
            label={group ? t("teams.sheet.save") : t("teams.sheet.createTeam")}
            disabled={!name.trim()}
            onPress={() => onSave({ name: name.trim().slice(0, 60), logo, leadId: lead, memberIds: members.map((bot) => bot.id), instructions })}
          />
        </SheetActions>
      </Modal.Content>
    </Modal>
  );
}
