import type { PluginTheme } from "@getpaseo/plugin";
import { useRpc } from "@getpaseo/plugin/client";
import { copyText, Icon, Modal, SettingsAction, SettingsCard, SettingsSection, SettingsSwitch, TextInput, useToast } from "@getpaseo/plugin/client/ui";
import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { Bot, BotAvatar, BotDefaults, Preset } from "../shared/bot";
import { exportBotRpc } from "../shared/rpc";
import { BOT_TEMPLATES, type BotTemplate } from "../shared/templates";
import { Avatar } from "./Avatar";
import { NewBotDefaults } from "./NewBotDefaults";
import type { LocalHost } from "./data";
import { errorText, MONO_FONT, MONO_PROPS, nativeTokens, useHover } from "./native";
import { Button, FormTextArea, SectionLink, SheetActions } from "./panel/controls";
import type { MenuEntry } from "./ui/Menu";
import { code, codeLine, ui } from "./typography";
import { t, useT, type Key, type Translate } from "./i18n";

type Colors = PluginTheme["colors"];

/** A built-in role's title or description in the app's language; bots made from it keep the English text. */
function templateText(translate: Translate, template: BotTemplate, field: "title" | "description"): string {
  const key = `app.templates.${template.id}.${field}` as Key;
  const text = translate(key);
  return text === key ? template[field] : text;
}

// ------------------------------------------------------------------ new bot

export function NewBotDialog({
  colors,
  presets,
  defaults,
  localHost,
  onDefaultsChange,
  onDeletePreset,
  onClose,
  onCreate,
  onImport,
}: {
  colors: Colors;
  presets: readonly Preset[];
  defaults: BotDefaults;
  localHost: LocalHost;
  onDefaultsChange(patch: Partial<BotDefaults>): void;
  onDeletePreset(preset: Preset): Promise<void>;
  onClose(): void;
  onCreate(start: { template?: BotTemplate; preset?: Preset } | undefined, defaults: BotDefaults): void;
  onImport(json: string): Promise<void>;
}) {
  const [json, setJson] = useState("");
  const [importing, setImporting] = useState(false);
  const [editingDefaults, setEditingDefaults] = useState(false);
  const [managingPresets, setManagingPresets] = useState(false);
  const [pendingPreset, setPendingPreset] = useState<string | null>(null);
  const [draftDefaults, setDraftDefaults] = useState(defaults);
  const defaultsRef = useRef(defaults);
  const toast = useToast();
  const t = useT();
  return (
    <Modal title={t("app.dialogs.newBot")} open onOpenChange={(open) => !open && onClose()}>
      <Modal.Content>
        <SettingsSection title={t("app.dialogs.startFrom")}>
          <SettingsCard>
            <StartRow colors={colors} label={t("app.dialogs.blankBot")} hint={t("app.dialogs.blankBotHint")} onPress={() => onCreate(undefined, defaultsRef.current)} />
            {BOT_TEMPLATES.map((template) => (
              <StartRow key={template.id} colors={colors} label={templateText(t, template, "title")} hint={templateText(t, template, "description")} avatar={{ seed: template.avatarSeed }} onPress={() => onCreate({ template }, defaultsRef.current)} />
            ))}
          </SettingsCard>
        </SettingsSection>
        {presets.length ? (
          <SettingsSection title={t("app.dialogs.yourPresets")} info={t("app.dialogs.yourPresetsInfo")} trailing={<SectionLink colors={colors} label={managingPresets ? t("app.common.done") : t("app.dialogs.manage")} icon={managingPresets ? "Check" : "Pencil"} onPress={() => setManagingPresets(!managingPresets)} />}>
            <SettingsCard>
              {presets.map((preset) => (
                managingPresets ? <SettingsAction key={preset.id} label={preset.name} hint={preset.title || preset.description} actionLabel={pendingPreset === preset.id ? t("app.dialogs.deletingEllipsis") : t("app.common.delete")} disabled={pendingPreset !== null} onPress={() => {
                  if (pendingPreset) return;
                  setPendingPreset(preset.id);
                  void onDeletePreset(preset).catch((error: unknown) => toast.error(errorText(error))).finally(() => setPendingPreset(null));
                }} /> : <StartRow key={preset.id} colors={colors} label={preset.name} hint={preset.title || preset.description} avatar={preset.avatar} onPress={() => onCreate({ preset }, defaultsRef.current)} />
              ))}
            </SettingsCard>
          </SettingsSection>
        ) : null}
        {editingDefaults ? <NewBotDefaults localHost={localHost} defaults={draftDefaults} trailing={<SectionLink colors={colors} label={t("app.common.done")} icon="Check" onPress={() => setEditingDefaults(false)} />} onChange={(patch) => {
          defaultsRef.current = { ...defaultsRef.current, ...patch };
          setDraftDefaults(defaultsRef.current);
          onDefaultsChange(patch);
        }} /> : <SettingsCard><SettingsAction label={t("app.defaults.title")} hint={t("app.dialogs.defaultsHint")} actionLabel={t("app.dialogs.configure")} onPress={() => setEditingDefaults(true)} /></SettingsCard>}
        <SettingsSection title={t("app.dialogs.import")} info={t("app.dialogs.importInfo")}>
          <FormTextArea
            colors={colors}
            monospace
            accessibilityLabel={t("app.dialogs.importFile")}
            value={json}
            onChangeText={setJson}
            autoCapitalize="none"
            autoCorrect={false}
            minHeight={120}
            placeholder='{"format": "paseo-bots", …}'
          />
          <SheetActions>
            <Button
              colors={colors}
              variant="default"
              label={importing ? t("app.dialogs.importing") : t("app.dialogs.import")}
              loading={importing}
              disabled={!json.trim()}
              onPress={() => {
                setImporting(true);
                void onImport(json)
                  .catch((error: unknown) => toast.error(errorText(error)))
                  .finally(() => setImporting(false));
              }}
            />
          </SheetActions>
        </SettingsSection>
      </Modal.Content>
    </Modal>
  );
}

/** A whole-row pressable settings row (settings card geometry: 16 padding, 14/12 text). */
function StartRow({ colors, label, hint, avatar, onPress }: { colors: Colors; label: string; hint: string; avatar?: Partial<BotAvatar> & { seed: string }; onPress(): void }) {
  const { hovered, hoverProps } = useHover();
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("app.dialogs.create", { label })}
      accessibilityHint={hint}
      onPress={onPress}
      {...hoverProps}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 16,
        paddingHorizontal: 16,
        backgroundColor: pressed || hovered ? colors.surface2 : "transparent",
      })}
    >
      {avatar ? (
        <Avatar avatar={avatar} size={28} dark={nativeTokens(colors).dark} />
      ) : (
        <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface2 }}>
          <Icon name="Plus" size={14} color={colors.foregroundMuted} />
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontSize: ui(14), color: colors.foreground }}>
          {label}
        </Text>
        {hint ? (
          <Text numberOfLines={2} style={{ marginTop: 4, fontSize: ui(12), color: colors.foregroundMuted }}>
            {hint}
          </Text>
        ) : null}
      </View>
      <Icon name="ChevronRight" size={14} color={hovered ? colors.foreground : colors.foregroundMuted} />
    </Pressable>
  );
}

// ------------------------------------------------------------------ rename

interface RenameDialogProps {
  colors: Colors;
  title: string;
  initialValue: string;
  placeholder?: string;
  submitLabel?: string;
  onClose(): void;
  onSubmit(value: string): Promise<void> | void;
}

/**
 * Paseo's AdaptiveRenameModal (components/rename-modal.tsx): the current name selected
 * in one input, the error inline, Cancel and Rename side by side. It stays open on errors.
 */
export function RenameDialog({ colors, title, initialValue, placeholder, submitLabel, onClose, onSubmit }: RenameDialogProps) {
  const t = useT();
  const [draft, setDraft] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const invalid = !draft.trim();
  const submitDisabled = pending || draft === initialValue || invalid;

  const submit = async () => {
    if (pending || draft === initialValue) return;
    if (invalid) {
      setError(t("app.dialogs.nameRequired"));
      return;
    }
    try {
      setPending(true);
      await onSubmit(draft.trim());
      setPending(false);
      onClose();
    } catch (err) {
      setPending(false);
      setError(err instanceof Error && err.message ? err.message : t("app.common.unableToSave"));
    }
  };
  const cancel = () => {
    if (!pending) onClose();
  };

  return (
    <Modal title={title} open onOpenChange={(open) => !open && cancel()}>
      <Modal.Content>
        <View style={{ gap: 12, paddingBottom: 8 }}>
          <TextInput
            accessibilityLabel={title}
            defaultValue={initialValue}
            onChangeText={(value) => {
              setDraft(value);
              setError(null);
            }}
            placeholder={placeholder}
            placeholderTextColor={colors.foregroundMuted}
            autoFocus
            selectTextOnFocus
            autoCapitalize="none"
            autoCorrect={false}
            editable={!pending}
            returnKeyType="done"
            onSubmitEditing={() => void submit()}
            style={{
              backgroundColor: colors.surface0,
              color: colors.foreground,
              paddingVertical: 12,
              paddingHorizontal: 12,
              borderRadius: 6,
              borderWidth: 1,
              borderColor: colors.border,
              fontSize: ui(14),
            }}
          />
          {error ? <Text accessibilityRole="alert" style={{ color: colors.statusDanger, fontSize: ui(14) }}>{error}</Text> : null}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <DialogButton colors={colors} label={t("app.common.cancel")} disabled={pending} onPress={cancel} />
            <DialogButton colors={colors} label={pending ? t("app.dialogs.saving") : submitLabel ?? t("app.dialogs.rename")} primary disabled={submitDisabled} onPress={() => void submit()} />
          </View>
        </View>
      </Modal.Content>
    </Modal>
  );
}

/** Paseo's Button size="sm": secondary (surface3) or default (accent). */
function DialogButton({ colors, label, primary, disabled, onPress }: { colors: Colors; label: string; primary?: boolean; disabled?: boolean; onPress(): void }) {
  const fill = primary ? colors.accent : nativeTokens(colors).surface3;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 32,
        paddingHorizontal: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: fill,
        backgroundColor: fill,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
      })}
    >
      <Text style={{ fontSize: ui(14), color: primary ? colors.accentForeground : colors.foreground }}>{label}</Text>
    </Pressable>
  );
}

// ------------------------------------------------------------------ menus

export interface BotMenuActions {
  bot: Bot;
  /** Set when the host exposes navigation and the bot's workspace is known. */
  onOpenInPaseo?: () => void;
  onOpenSettings(): void;
  onTogglePin(): void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onRename(): void;
  onDuplicate(): Promise<void>;
  onExport(): void;
  onCopyId(): void;
  onSaveAsPreset(): void;
  onToggleArchive(): void;
  onDelete(): Promise<void>;
}

/** The bot menu, after Paseo's project menu (sidebar-workspace-list.tsx ProjectMenuItems). */
export function botMenuEntries(actions: BotMenuActions): MenuEntry[] {
  const { bot } = actions;
  const entries: MenuEntry[] = [{ label: t("app.menu.openBotSettings"), icon: "Settings", onSelect: actions.onOpenSettings }];
  if (actions.onOpenInPaseo) entries.push({ label: t("app.menu.openInPaseo"), icon: "ExternalLink", onSelect: actions.onOpenInPaseo });
  entries.push({ label: bot.pinned ? t("app.menu.unpin") : t("app.menu.pinToTop"), icon: bot.pinned ? "PinOff" : "Pin", onSelect: actions.onTogglePin });
  if (actions.onMoveUp || actions.onMoveDown) {
    entries.push({ label: t("app.menu.moveUp"), icon: "ArrowUp", disabled: !actions.onMoveUp, onSelect: () => actions.onMoveUp?.() });
    entries.push({ label: t("app.menu.moveDown"), icon: "ArrowDown", disabled: !actions.onMoveDown, onSelect: () => actions.onMoveDown?.() });
  }
  entries.push(
    { label: t("app.surface.renameBot"), icon: "Pencil", onSelect: actions.onRename },
    { label: t("app.menu.duplicate"), icon: "CopyPlus", pendingLabel: t("app.menu.duplicating"), onSelect: actions.onDuplicate },
    { label: t("app.menu.saveAsPreset"), icon: "BookmarkPlus", onSelect: actions.onSaveAsPreset },
    { label: t("app.menu.export"), icon: "Share", onSelect: actions.onExport },
    { label: t("app.menu.copyBotId"), icon: "Copy", onSelect: actions.onCopyId },
    { kind: "separator" },
    { label: bot.archived ? t("app.menu.unarchiveBot") : t("app.menu.archiveBot"), icon: bot.archived ? "ArchiveRestore" : "Archive", onSelect: actions.onToggleArchive },
    { label: t("app.menu.deleteBot"), icon: "Trash2", destructive: true, pendingLabel: t("app.menu.deleting"), onSelect: actions.onDelete },
  );
  return entries;
}

export interface ChatMenuActions {
  pinned: boolean;
  onCopyPath(): void;
  onCopyId(): void;
  onCopyTranscript(): Promise<void>;
  onTogglePin(): void;
  /** Present in manual order; undefined at an edge. `null` hides the pair (pinned chats, activity order). */
  move: { up?: () => void; down?: () => void } | null;
  onOpenInPaseo?: () => void;
  onArchive(): Promise<void>;
}

/** The chat menu, after Paseo's workspace menu (sidebar/sidebar-workspace-menu.tsx). */
export function chatMenuEntries(actions: ChatMenuActions): MenuEntry[] {
  const entries: MenuEntry[] = [
    { label: t("app.menu.copyPath"), icon: "Copy", onSelect: actions.onCopyPath },
    { label: t("app.menu.copyChatId"), icon: "Copy", onSelect: actions.onCopyId },
    { label: t("app.menu.copyTranscript"), icon: "FileText", pendingLabel: t("app.menu.copying"), onSelect: actions.onCopyTranscript },
    { label: actions.pinned ? t("app.menu.unpin") : t("app.menu.pinToTop"), icon: actions.pinned ? "PinOff" : "Pin", onSelect: actions.onTogglePin },
  ];
  if (actions.move) {
    entries.push({ label: t("app.menu.moveUp"), icon: "ArrowUp", disabled: !actions.move.up, onSelect: () => actions.move?.up?.() });
    entries.push({ label: t("app.menu.moveDown"), icon: "ArrowDown", disabled: !actions.move.down, onSelect: () => actions.move?.down?.() });
  }
  if (actions.onOpenInPaseo) entries.push({ label: t("app.menu.openInPaseo"), icon: "ExternalLink", onSelect: actions.onOpenInPaseo });
  entries.push({ label: t("app.menu.archive"), icon: "Archive", pendingLabel: t("app.menu.archiving"), onSelect: actions.onArchive });
  return entries;
}

// ------------------------------------------------------------------ export

export function ExportDialog({ colors, bot, onClose }: { colors: Colors; bot: Bot; onClose(): void }) {
  const exportBot = useRpc(exportBotRpc);
  const toast = useToast();
  const t = useT();
  const [includeMemory, setIncludeMemory] = useState(false);
  const [json, setJson] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    setJson(null);
    exportBot({ bot, includeMemory })
      .then((result) => !cancelled && setJson(result.json))
      .catch((error: unknown) => toast.error(errorText(error)));
    return () => {
      cancelled = true;
    };
    // The bot is a snapshot for this dialog; rebuild only when the memory choice changes.
  }, [includeMemory]);
  return (
    <Modal title={t("app.dialogs.exportTitle", { name: bot.name })} open onOpenChange={(open) => !open && onClose()}>
      <Modal.Content>
        <SettingsCard>
          <SettingsSwitch
            label={t("app.dialogs.includeMemory")}
            hint={t("app.dialogs.includeMemoryHint")}
            value={includeMemory}
            onValueChange={setIncludeMemory}
          />
          <SettingsAction
            label={t("app.dialogs.copyBotFile")}
            hint={json ? t("app.dialogs.copyBotFileHint", { size: (json.length / 1000).toFixed(1) }) : t("app.dialogs.building")}
            actionLabel={t("app.dialogs.copy")}
            disabled={!json}
            onPress={() => void copyText(json!).then(() => toast.show(t("app.dialogs.botFileCopied"), { variant: "success" }))}
          />
        </SettingsCard>
        <Text {...MONO_PROPS} selectable numberOfLines={16} style={{ fontFamily: MONO_FONT, fontSize: code(), lineHeight: codeLine(), color: colors.foregroundMuted }}>
          {json ?? ""}
        </Text>
      </Modal.Content>
    </Modal>
  );
}
