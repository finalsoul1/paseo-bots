import type { PluginTheme } from "@getpaseo/plugin";
import { useRpc } from "@getpaseo/plugin/client";
import { SettingsAction, SettingsCard, SettingsRow, SettingsSection, useToast } from "@getpaseo/plugin/client/ui";
import { useState } from "react";
import { View } from "react-native";
import { accountLabel, type AppAccount, type AppCard } from "../../shared/apps";
import type { Bot } from "../../shared/bot";
import { appsDisconnectRpc, appsRenameRpc } from "../../shared/rpc";
import { RenameDialog } from "../BotDialogs";
import { confirmDialog, errorText } from "../native";
import { Button } from "../panel/controls";
import { useAppsInvalidate } from "./apps";
import { BotsCard, PageTitle } from "./parts";
import { useT, type Key } from "../i18n";

type Colors = PluginTheme["colors"];

const STATUS_TEXT: Record<AppAccount["status"], Key> = {
  connected: "library.common.connected",
  pending: "library.app.statusPending",
  failed: "library.app.statusFailed",
};

interface AppPageProps {
  colors: Colors;
  app: AppCard;
  accounts: AppAccount[];
  bots: Bot[];
  showTitle: boolean;
  onToggleBot(bot: Bot, on: boolean): void;
  onDisconnected(): void;
  /** Opens a sign-in for another account of the app, named `alias`. */
  onConnect(alias: string): Promise<void>;
}

/** One connected app: its accounts (named to tell them apart) and which bots may use it. */
export function AppPage({ colors, app, accounts, bots, showTitle, onToggleBot, onDisconnected, onConnect }: AppPageProps) {
  const disconnect = useRpc(appsDisconnectRpc);
  const rename = useRpc(appsRenameRpc);
  const invalidate = useAppsInvalidate();
  const toast = useToast();
  const t = useT();
  const [naming, setNaming] = useState<AppAccount | "new" | null>(null);

  const remove = async (account: AppAccount) => {
    const confirmed = await confirmDialog({
      title: t("library.app.disconnectTitle", { name: app.name }),
      message: t("library.app.disconnectMessage"),
      confirmLabel: t("library.common.disconnect"),
      destructive: true,
    });
    if (!confirmed) return;
    try {
      await disconnect({ accountId: account.id });
      await invalidate();
      if (accounts.length === 1) onDisconnected();
    } catch (error) {
      toast.error(t("library.app.disconnectFailed", { error: errorText(error) }));
    }
  };

  return (
    <>
      {showTitle ? <PageTitle colors={colors} title={app.name} /> : null}
      <SettingsSection title={t("library.app.accounts")} info={t("library.app.accountsInfo")}>
        <SettingsCard>
          {accounts.map((account) => (
            <SettingsRow key={account.id} label={accountLabel(account, app.name)} hint={[account.alias ? account.name : null, t(STATUS_TEXT[account.status])].filter(Boolean).join(" · ")}>
              <View style={{ flexDirection: "row", gap: 4 }}>
                <Button colors={colors} variant="ghost" size="xs" label={t("library.app.rename")} onPress={() => setNaming(account)} />
                <Button colors={colors} variant="ghost" size="xs" label={t("library.common.disconnect")} onPress={() => void remove(account)} />
              </View>
            </SettingsRow>
          ))}
          <SettingsAction label={t("library.app.addAccount")} hint={t("library.app.addAccountHint")} actionLabel={t("library.common.connect")} onPress={() => setNaming("new")} />
        </SettingsCard>
      </SettingsSection>
      <BotsCard colors={colors} bots={bots} info={t("library.parts.botsInfoApp")} uses={(bot) => bot.apps.includes(app.slug)} onToggle={onToggleBot} />
      {naming ? (
        <RenameDialog
          colors={colors}
          title={naming === "new" ? t("library.app.addAccountTitle", { name: app.name }) : t("library.app.nameAccount")}
          initialValue={naming === "new" ? "" : (naming.alias ?? "")}
          placeholder={t("library.app.namePlaceholder")}
          submitLabel={naming === "new" ? t("library.app.continue") : t("library.common.save")}
          onClose={() => setNaming(null)}
          onSubmit={async (alias) => {
            if (naming === "new") await onConnect(alias);
            else {
              await rename({ accountId: naming.id, alias });
              await invalidate();
            }
            setNaming(null);
          }}
        />
      ) : null}
    </>
  );
}
