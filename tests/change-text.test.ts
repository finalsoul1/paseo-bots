import { describe, expect, it } from "vitest";
import { changeWarnings as cardWarnings, describeChange as cardLine } from "../client/chat/stream/change-text";
import { translate, type Translate } from "../client/i18n";
import { changeWarnings, ChangesSchema, describeChange } from "../shared/changes";

const english: Translate = (key, params) => translate("en", key, params);
const korean: Translate = (key, params) => translate("ko", key, params);

const changes = ChangesSchema.parse([
  { type: "create_bot", name: "Juno", role: "research", title: "Lead\nresearcher", description: "x", model: null, mode: "plan", contact_bots: "allow", skills: ["notes"], apps: [{ app: "gmail", tools: "read" }], working_folder: "/tmp/juno", pinned: true },
  { type: "update_bot", bot: "Scout", name: "Scout 2", thinking: null, archived: false, add_skills: ["a"], remove_skills: ["b"], add_mcp_servers: ["c"], remove_mcp_servers: ["d"], add_apps: [{ app: "slack", tools: ["send"] }], remove_apps: ["notion"], allow_tools: ["github/search"], disallow_tools: ["github/push"] },
  { type: "update_bot", bot: "Scout" },
  { type: "delete_bot", bot: "Chief" },
  { type: "add_routine", bot: "Scout", name: "Digest", instructions: "Summarise", schedule: { type: "cron", cron: "0 9 * * 1-5" } },
  { type: "update_routine", bot: "Scout", routine: "Digest", name: "Daily", instructions: "New", enabled: false },
  { type: "update_routine", bot: "Scout", routine: "Digest" },
  { type: "delete_routine", bot: "Scout", routine: "Digest" },
  { type: "create_team", name: "Studio", lead: "Juno", members: ["Juno", "Mika"], instructions: "Be kind" },
  { type: "update_team", team: "Studio", name: "Lab", lead: null, add_members: ["Ally"], remove_members: ["Mika"], instructions: "" },
  { type: "update_team", team: "Studio" },
  { type: "delete_team", team: "Studio" },
  { type: "set_skill", skill: "notes", enabled: false },
  { type: "add_mcp_server", name: "files", command: "npx", args: ["files-mcp"] },
  { type: "add_mcp_server", name: "remote", url: "https://example.com/mcp" },
  { type: "set_mcp_server", server: "files", enabled: true },
  { type: "remove_mcp_server", server: "files" },
  { type: "set_defaults", provider: "claude", contact_bots: "off" },
  { type: "set_defaults" },
  { type: "save_preset", bot: "Scout" },
  { type: "delete_preset", preset: "Scout" },
]);

describe("proposal card wording", () => {
  it("matches the shared English wording", () => {
    expect(changes.map((change) => cardLine(english, change))).toEqual(changes.map(describeChange));
    expect(cardWarnings(english, changes)).toEqual(changeWarnings(changes));
  });

  it("reads in Korean", () => {
    expect(cardLine(korean, changes[3]!)).toBe("**봇 Chief 삭제**; 채팅은 Paseo 기록에 남습니다");
    expect(cardLine(korean, changes[8]!)).toBe("**새 팀 Studio**: 총괄 Juno; 팀원 Mika; 공통 지침");
    expect(changes.map((change) => cardLine(korean, change)).join("\n")).not.toMatch(/chat\.changes\./);
  });
});
