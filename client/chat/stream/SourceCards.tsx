import type { PluginTheme } from "@getpaseo/plugin";
import { openExternalUrl } from "@getpaseo/plugin/client";
import { SettingsAction, SettingsCard, SettingsSection, useToast } from "@getpaseo/plugin/client/ui";
import { useState } from "react";
import type { ToolSource } from "../../../shared/tool-results";
import { errorText } from "../../native";
import { useT } from "../../i18n";

export function SourceCards({ sources }: { colors: PluginTheme["colors"]; sources: ToolSource[] }) {
  const toast = useToast();
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? sources : sources.slice(0, 3);
  return <SettingsSection title={t("chat.sources.title")}><SettingsCard>
    {shown.map((source) => <SettingsAction key={source.url} label={source.title} hint={[source.domain, source.description].filter(Boolean).join(" · ")} actionLabel={t("chat.sources.open")} onPress={() => void openExternalUrl(source.url).catch((error) => toast.error(t("chat.sources.openFailed", { error: errorText(error) })))} />)}
    {sources.length > 3 ? <SettingsAction label={t("chat.sources.count", { count: sources.length })} actionLabel={expanded ? t("chat.sources.showFewer") : t("chat.sources.showAll")} onPress={() => setExpanded((value) => !value)} /> : null}
  </SettingsCard></SettingsSection>;
}
