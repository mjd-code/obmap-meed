import { SettingsHub } from "@/domains/settings/components/SettingsHub";
import {
  resolveSettingsSelection,
  type SettingsSubId,
} from "@/domains/settings/shared/utils/settingsCatalog";
import type { LeafViewProps } from "@/domains/workspace/components/WorkspaceViewRegistry";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";

export default function SettingsLeaf({ leaf }: LeafViewProps) {
  const active: SettingsSubId = resolveSettingsSelection(leaf.view.settingsSection).subSettingId;

  const handleSectionChange = (newSec: SettingsSubId) => {
    useWorkspaceStore.getState().setLeafView(leaf.id, {
      ...leaf.view,
      settingsSection: newSec,
    });
  };

  return <SettingsHub mode="workspace_tab" active={active} onSectionChange={handleSectionChange} />;
}
