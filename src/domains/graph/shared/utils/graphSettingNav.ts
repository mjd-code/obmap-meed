import { Globe, Link2, Network, Palette, Search, Sparkles, type LucideIcon } from 'lucide-react';

export type SettingGroup = 'search' | 'layout' | 'colors' | 'atmosphere' | 'appearance' | 'global';
export type SmartZoomAction = 'fit' | 'selection' | 'reset';

export const PANEL_TITLES: Record<SettingGroup, string> = {
  search: 'Search & Filters',
  layout: 'Layout & Hierarchy',
  colors: 'Color Engine',
  atmosphere: 'Atmosphere & Living Canvas',
  appearance: 'Nodes & Links',
  global: 'Graph Global & Templates',
};

export interface GraphNavItemConfig {
  id: SettingGroup;
  label: string;
  icon: LucideIcon;
  iconClassName?: string;
  badgeFilter?: boolean;
}

export const GRAPH_CONTROL_NAV_ITEMS: GraphNavItemConfig[] = [
  { id: 'search', label: 'Search & Filters', icon: Search, badgeFilter: true },
  { id: 'layout', label: 'Layout & Hierarchy', icon: Network },
  { id: 'colors', label: 'Color Engine', icon: Palette, iconClassName: 'text-primary' },
  {
    id: 'atmosphere',
    label: 'Atmosphere & Living Canvas',
    icon: Sparkles,
    iconClassName: 'text-primary',
  },
  { id: 'appearance', label: 'Nodes & Links', icon: Link2 },
  { id: 'global', label: 'Graph Global & Templates', icon: Globe },
];
