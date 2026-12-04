import type { PluginTheme } from "@getpaseo/plugin";
import { openExternalUrl, useRpc } from "@getpaseo/plugin/client";
import { SettingsAction, SettingsCard, SettingsRow, SettingsSection } from "@getpaseo/plugin/client/ui";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { matchesQuery } from "../../shared/library";
import { appsRemoveKeyRpc, appsLoginRpc, appsCancelLoginRpc } from "../../shared/rpc";
import { Button, CardNote, RowText, SearchField, SectionMeta, StatusBadge } from "../panel/controls";
import { useAppsAccounts, useAppsCatalog, useAppsInvalidate, useAppsStatus } from "./apps";
import { AppLogo, DangerZone, PageTitle } from "./parts";
import { errorText } from "../native";
import { useT } from "../i18n";

type Colors = PluginTheme["colors"];

/** Rows rendered at once; the catalog runs past a thousand apps, so search narrows it. */
const SHOWN = 50;

interface AppsPageProps {
  colors: Colors;
  showTitle: boolean;
  /** App whose sign-in is open in the browser. */
  pending: string | null;
  onConnect(slug: string): void;
}

/** Composio setup, then the app catalog with a Connect button per app. */
export function AppsPage({ colors, showTitle, pending, onConnect }: AppsPageProps) {
  const t = useT();
  const status = useAppsStatus();
  const configured = status.data?.configured ?? false;
  const invalidate = useAppsInvalidate();
  const email = status.data?.account?.email;
  const organization = status.data?.account?.organization;
  useEffect(() => {
    if (configured) void invalidate();
  }, [configured, email, organization]);
  return (
    <>
      {showTitle ? <PageTitle colors={colors} title={t("library.common.connectedApps")} /> : null}
      {status.isError ? <SettingsRow label={t("library.apps.statusFailed")} error={errorText(status.error)} /> : null}
      {status.isLoading ? <CardNote colors={colors} loading text={t("library.apps.loading")} /> : configured ? <Catalog colors={colors} pending={pending} onConnect={onConnect} accountLabel={status.data?.account ? `${status.data.account.email} · ${status.data.account.organization}` : null} /> : <Setup colors={colors} />}
    </>
  );
}

function Setup({ colors, legacy = false }: { colors: Colors; legacy?: boolean }) {
  const t = useT();
  const startLogin = useRpc(appsLoginRpc);
  const cancelLogin = useRpc(appsCancelLoginRpc);
  const status = useAppsStatus();
  const invalidate = useAppsInvalidate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const login = status.data?.login;
  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await startLogin({});
      await invalidate();
      await openExternalUrl(next.url);
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  };
  const cancel = async () => {
    setBusy(true);
    setError(null);
    try {
      await cancelLogin({});
      await invalidate();
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  };
  return (
    <SettingsSection
      title="Composio"
      info={legacy
        ? t("library.apps.setupInfoLegacy")
        : t("library.apps.setupInfo")}
    >
      <SettingsCard>
        {login ? (
          <>
            <SettingsRow label={t("library.apps.waitingApproval")} hint={t("library.apps.waitingHint", { code: login.code, time: new Date(login.expiresAt).toLocaleTimeString() })} />
            <SettingsAction label={t("library.common.continueSignIn")} actionLabel={t("library.common.openBrowser")} onPress={() => void openExternalUrl(login.url).catch((caught) => setError(errorText(caught)))} />
            <SettingsAction label={t("library.common.cancelSignIn")} actionLabel={t("library.common.cancel")} disabled={busy} onPress={() => void cancel()} />
          </>
        ) : (
          <SettingsAction label={t("library.apps.signInTo")} hint={t("library.apps.signInHint")} actionLabel={busy ? t("library.apps.opening") : t("library.apps.signIn")} disabled={busy} onPress={() => void start()} />
        )}
        {error || status.data?.loginError ? <SettingsRow label={t("library.apps.signInFailed")} error={error ?? status.data?.loginError ?? undefined} /> : null}
      </SettingsCard>
    </SettingsSection>
  );
}

function Catalog({ colors, pending, onConnect, accountLabel }: { colors: Colors; pending: string | null; onConnect(slug: string): void; accountLabel: string | null }) {
  const t = useT();
  const catalog = useAppsCatalog(true);
  const accounts = useAppsAccounts(true, pending !== null);
  const removeKey = useRpc(appsRemoveKeyRpc);
  const invalidate = useAppsInvalidate();
  const [query, setQuery] = useState("");
  const apps = catalog.data?.apps ?? [];
  const connected = new Set((accounts.data?.accounts ?? []).filter((account) => account.status === "connected").map((account) => account.slug));
  const matches = apps.filter((app) => matchesQuery(query, app.name, app.slug, app.description));
  const shown = matches.slice(0, SHOWN);

  return (
    <>
      {!accountLabel ? <Setup colors={colors} legacy /> : null}
      <View style={{ marginBottom: 12 }}>
        <SearchField colors={colors} value={query} onChangeText={setQuery} placeholder={t("library.apps.search")} />
      </View>
      <SettingsSection title={t("library.apps.apps")} trailing={apps.length ? <SectionMeta colors={colors} text={t("library.apps.count", { total: apps.length.toLocaleString() })} /> : undefined}>
        <SettingsCard>
          {catalog.isLoading ? <CardNote colors={colors} loading text={t("library.apps.loadingApps")} /> : null}
          {catalog.isError ? <SettingsRow label={t("library.apps.loadFailed")} error={catalog.error instanceof Error ? catalog.error.message : String(catalog.error)} /> : null}
          {!catalog.isLoading && !catalog.isError && matches.length === 0 ? <CardNote colors={colors} text={query.trim() ? t("library.apps.noMatch", { query: query.trim() }) : t("library.apps.none")} /> : null}
          {shown.map((app) => (
            <View key={app.slug} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 16, minHeight: 56 }}>
              <AppLogo colors={colors} app={app} />
              <RowText colors={colors} label={app.name} hint={app.description || null} hintLines={1} />
              {connected.has(app.slug) ? (
                <StatusBadge colors={colors} label={t("library.common.connected")} variant="success" />
              ) : (
                <Button colors={colors} variant="outline" label={pending === app.slug ? t("library.apps.waiting") : t("library.common.connect")} loading={pending === app.slug} disabled={pending !== null && pending !== app.slug} onPress={() => onConnect(app.slug)} />
              )}
            </View>
          ))}
          {matches.length > SHOWN ? <CardNote colors={colors} text={t("library.apps.showing", { shown: SHOWN, total: matches.length.toLocaleString() })} /> : null}
        </SettingsCard>
      </SettingsSection>
      <DangerZone
        label={t("library.apps.composioAccount")}
        hint={accountLabel ?? t("library.apps.projectKey")}
        actionLabel={t("library.apps.signOut")}
        confirmTitle={t("library.apps.signOutTitle")}
        confirmMessage={t("library.apps.signOutMessage")}
        onConfirm={() => void removeKey({}).then(invalidate)}
      />
    </>
  );
}
