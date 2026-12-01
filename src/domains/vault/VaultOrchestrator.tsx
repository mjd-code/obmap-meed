import React from "react";
import { VaultCard, type VaultCardProps } from "@/domains/vault/components/VaultCard";
import {
  VaultStorageSelector,
  type VaultStorageSelectorProps,
} from "@/domains/vault/components/VaultStorageSelector";

export type VaultOrchestratorProps =
  | ({ mode: "selector" } & VaultStorageSelectorProps)
  | ({ mode?: "card" } & VaultCardProps);

export const VaultOrchestrator: React.FC<VaultOrchestratorProps> = (props) => {
  if (props.mode === "selector") {
    const { mode: _mode, ...selectorProps } = props;
    return <VaultStorageSelector {...selectorProps} />;
  }
  const { mode: _mode, ...cardProps } = props;
  return <VaultCard {...cardProps} />;
};

export default VaultOrchestrator;
