import type { IconName, WindowKind } from '../types';
import { contentValue } from './publicContent';

export type DesktopProgram = Exclude<WindowKind, 'admin' | 'project' | 'message'>;

export interface DesktopShortcut {
  kind: DesktopProgram;
  name: string;
  icon: IconName;
  visible: boolean;
}

export const defaultDesktopShortcuts: DesktopShortcut[] = [
  { kind: 'welcome', name: 'Start Here', icon: 'windows', visible: true },
  { kind: 'achievements', name: 'Achievements', icon: 'favorites', visible: true },
  { kind: 'hire', name: 'Hire Me', icon: 'contact', visible: true },
  { kind: 'skills', name: 'Skills & Tools', icon: 'skills', visible: true },
  { kind: 'projects', name: 'My Projects', icon: 'folder', visible: true },
  { kind: 'websites', name: 'Deployed Websites', icon: 'websites', visible: true },
  { kind: 'about', name: 'About Me', icon: 'about', visible: true },
  { kind: 'cv', name: 'My CV', icon: 'cv', visible: true },
  { kind: 'computer', name: 'My Computer', icon: 'computer', visible: true },
  { kind: 'browser', name: 'Internet Explorer', icon: 'browser', visible: true },
  { kind: 'contact', name: 'Contact Me', icon: 'contact', visible: true },
  { kind: 'pinball', name: '3D Pinball Space Cadet', icon: 'pinball', visible: true },
  { kind: 'recycle', name: 'Recycle Bin', icon: 'recycle', visible: true },
];

export const desktopShortcuts = contentValue('desktop', defaultDesktopShortcuts);
