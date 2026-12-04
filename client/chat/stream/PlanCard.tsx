import type { PluginTheme } from "@getpaseo/plugin";
import { Icon } from "@getpaseo/plugin/client/ui";
import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import type { PlanOutcome } from "../../../shared/tools";
import { Markdown } from "../../Markdown";
import { ui } from "../../typography";
import { useT, type Key } from "../../i18n";

type Colors = PluginTheme["colors"];

interface PlanCardProps {
  colors: Colors;
  title?: string;
  description?: string;
  text: string;
  outcome?: PlanOutcome;
  footer?: ReactNode;
  disableOuterSpacing?: boolean;
}

const TITLES: Record<Exclude<PlanOutcome, "pending">, Key> = {
  rejected: "chat.plan.rejected",
  approved: "chat.plan.approved",
  canceled: "chat.plan.canceled",
};

/** Paseo's PlanCard (components/plan-card.tsx): a collapsible plan with an optional action footer. */
export function PlanCard(props: PlanCardProps) {
  // A resolution starts its own presentation state.
  return <PlanCardContent key={props.outcome ?? "proposed"} {...props} />;
}

function PlanCardContent({ colors, title, description, text, outcome, footer, disableOuterSpacing = false }: PlanCardProps) {
  const [expanded, setExpanded] = useState(outcome !== "rejected" && outcome !== "canceled");
  const t = useT();
  const resolvedTitle = title ?? (!outcome || outcome === "pending" ? t("chat.plan.title") : t(TITLES[outcome]));
  return (
    <View
      style={{
        marginVertical: disableOuterSpacing ? 0 : 12,
        padding: 12,
        borderRadius: 8,
        borderWidth: 1,
        backgroundColor: colors.surface1,
        borderColor: colors.border,
        gap: 8,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={resolvedTitle}
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((value) => !value)}
        style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 24 }}
      >
        <View style={expanded ? { transform: [{ rotate: "90deg" }] } : undefined}>
          <Icon name="ChevronRight" size={16} color={colors.foregroundMuted} />
        </View>
        <Text style={{ color: colors.foreground, flexShrink: 1, fontSize: ui(14), lineHeight: 22 }}>{resolvedTitle}</Text>
      </Pressable>
      {expanded ? (
        <View style={{ gap: 8 }}>
          {description ? <Text style={{ color: colors.foregroundMuted, fontSize: ui(14), lineHeight: 20 }}>{description}</Text> : null}
          <View>
            <Markdown colors={colors} text={text} linkify={false} />
          </View>
        </View>
      ) : null}
      {footer ? <View style={{ gap: 8 }}>{footer}</View> : null}
    </View>
  );
}
