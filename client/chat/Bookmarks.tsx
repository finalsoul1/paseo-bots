import type { PluginTheme } from "@getpaseo/plugin";
import { Modal, SettingsAction, SettingsCard, SettingsInput, SettingsRow, SettingsSection, useToast } from "@getpaseo/plugin/client/ui";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { bookmarkKey, setMessageBookmark, type MessageBookmark } from "../../shared/bookmarks";
import { errorText } from "../native";
import { useBotSettings } from "../useBotSettings";
import { useT } from "../i18n";

type Colors = PluginTheme["colors"];

export function useMessageBookmarks(botId: string, hostId: string, chatId: string | null) {
  const { settings, commit } = useBotSettings();
  const toast = useToast();
  const t = useT();
  const pending = useRef(new Set<string>());
  const entries = settings.status === "ready" ? settings.values.bookmarks : undefined;
  const bookmarks = useMemo(() => (entries ?? []).filter((entry) => entry.botId === botId && entry.hostId === hostId), [entries, botId, hostId]);
  const savedRows = useMemo(() => new Set(bookmarks.filter((entry) => entry.chatId === chatId).map((entry) => entry.rowKey)), [bookmarks, chatId]);
  const change = async (bookmark: MessageBookmark, saved: boolean) => {
    const key = bookmarkKey(bookmark);
    if (pending.current.has(key)) return;
    pending.current.add(key);
    try {
      const ok = await commit((values) => ({ ...values, bookmarks: setMessageBookmark(values.bookmarks ?? [], bookmark, saved) }));
      if (ok) toast.show(saved ? t("chat.bookmarks.saved") : t("chat.bookmarks.removed"), { variant: "success" });
    } catch (error) { toast.error(errorText(error)); }
    finally { pending.current.delete(key); }
  };
  return { bookmarks, savedRows, ready: settings.status === "ready", change };
}

export function BookmarksSheet({ botName, bookmarks, onOpen, onRemove, onClose }: { colors: Colors; botName: string; bookmarks: readonly MessageBookmark[]; onOpen(bookmark: MessageBookmark): void; onRemove(bookmark: MessageBookmark): void; onClose(): void }) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(50);
  useEffect(() => setLimit(50), [query]);
  const search = query.trim().toLocaleLowerCase();
  const shown = bookmarks.filter((entry) => !search || `${entry.chatTitle} ${entry.role === "user" ? t("chat.bookmarks.you") : botName}`.toLocaleLowerCase().includes(search));
  return <Modal title={t("chat.bookmarks.sheetTitle", { bot: botName })} open onOpenChange={(open) => !open && onClose()}>
    <Modal.Content>
      <SettingsSection title={t("chat.bookmarks.title")} info={t("chat.bookmarks.info")}>
        <SettingsCard>
          {bookmarks.length ? <SettingsInput label={t("chat.bookmarks.find")} initialValue={query} onChangeText={setQuery} placeholder={t("chat.bookmarks.findPlaceholder")} /> : null}
          {!shown.length ? <SettingsRow label={search ? t("chat.bookmarks.noMatches") : t("chat.bookmarks.empty")} hint={search ? t("chat.bookmarks.noMatchesHint") : t("chat.bookmarks.emptyHint")} /> : null}
          {shown.slice(0, limit).map((entry) => <Fragment key={bookmarkKey(entry)}>
            <SettingsAction label={entry.chatTitle || t("chat.bookmarks.untitled")} hint={`${entry.role === "user" ? t("chat.bookmarks.yourMessage") : t("chat.bookmarks.botReply", { bot: botName })} · ${entry.messageAt ? new Date(entry.messageAt).toLocaleString() : t("chat.bookmarks.messageNumber", { number: entry.rowKey.slice(1) })}`} actionLabel={t("chat.bookmarks.open")} onPress={() => onOpen(entry)} />
            <SettingsAction label={t("chat.bookmarks.bookmark")} hint={t("chat.bookmarks.savedFrom", { chat: entry.chatTitle || t("chat.bookmarks.untitled") })} actionLabel={t("chat.bookmarks.remove")} onPress={() => onRemove(entry)} />
          </Fragment>)}
          {shown.length > limit ? <SettingsAction label={t("chat.bookmarks.more", { count: shown.length - limit })} actionLabel={t("chat.bookmarks.showMore")} onPress={() => setLimit((value) => value + 50)} /> : null}
        </SettingsCard>
      </SettingsSection>
    </Modal.Content>
  </Modal>;
}
