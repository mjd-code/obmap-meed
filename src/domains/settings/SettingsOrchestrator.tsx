import React from 'react';
import { SettingsHub } from '@/domains/settings/components/SettingsHub';
export { CommandPalette } from '@/domains/settings/components/SettingsCommandPalette';

/**
 * SettingsOrchestrator: Entry point tunggal pengaturan preferensi, vault, dan skema
 */
export const SettingsOrchestrator: React.FC = () => {
  return <SettingsHub />;
};

export default SettingsOrchestrator;
