import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BrowserTarget, WindowKind } from './types';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useSound } from './hooks/useSound';
import { useWindowManager } from './hooks/useWindowManager';
import { SystemContext, type ClippyStatus, type SystemSettings } from './context/SystemContext';
import { Desktop } from './components/desktop/Desktop';
import { ClippyAssistant } from './components/desktop/ClippyAssistant';
import { Taskbar } from './components/taskbar/Taskbar';
import { WindowManager } from './components/windows/WindowManager';
import { StartupSequence } from './components/startup/StartupSequence';
import { defaultWallpaperId } from './data/wallpapers';
import { appearance } from './data/interfaceContent';
import { profile } from './data/profile';
import { achievementById, windowAchievements, type AchievementId, type AchievementProgress } from './data/achievements';
import { IconGlyph } from './components/common/IconGlyph';

const defaultSettings: SystemSettings = { wallpaper: appearance.wallpaper || defaultWallpaperId, theme: appearance.theme, soundEnabled: true, volume: .7, highContrast: false, textScale: 1, pointer: 'classic', username: profile.name };
export default function App() {
  const [settings, setSettings] = useLocalStorage('xp-settings', defaultSettings);
  const [achievementProgress, setAchievementProgress] = useLocalStorage<AchievementProgress>('xp-achievements', {});
  const [started, setStarted] = useState(false);
  const [poweredOff, setPoweredOff] = useState(false);
  const [blueScreen, setBlueScreen] = useState(false);
  const [clippyStatus, setClippyStatus] = useState<ClippyStatus>('bin');
  const [achievementToast, setAchievementToast] = useState<AchievementId | null>(null);
  const startupSoundPending = useRef(true);
  const achievementProgressRef = useRef(achievementProgress);
  const achievementTimer = useRef<number | null>(null);
  const clippyTimer = useRef<number | null>(null);
  const manager = useWindowManager();
  const play = useSound(settings.soundEnabled, settings.volume);
  const completeStartup = useCallback(() => setStarted(true), []);
  const enterStartup = useCallback(() => setStarted(true), []);
  useEffect(() => {
    if (!started || !startupSoundPending.current) return;
    const playStartup = () => {
      if (!startupSoundPending.current) return;
      startupSoundPending.current = false;
      void play('startup');
    };
    window.addEventListener('pointerdown', playStartup, { once: true, capture: true });
    return () => window.removeEventListener('pointerdown', playStartup, { capture: true });
  }, [play, started]);
  const unlockAchievement = useCallback((id: AchievementId) => {
    if (achievementProgressRef.current[id] || !achievementById.has(id)) return;
    const next = { ...achievementProgressRef.current, [id]: new Date().toISOString() };
    achievementProgressRef.current = next;
    setAchievementProgress(next);
    setAchievementToast(id);
    play('balloon');
    if (achievementTimer.current) window.clearTimeout(achievementTimer.current);
    achievementTimer.current = window.setTimeout(() => setAchievementToast(null), 4200);
  }, [play, setAchievementProgress]);
  const restoreClippy = useCallback(() => {
    if (clippyTimer.current) window.clearTimeout(clippyTimer.current);
    setClippyStatus('desktop');
  }, []);
  const discardClippy = useCallback(() => {
    if (clippyTimer.current) window.clearTimeout(clippyTimer.current);
    setClippyStatus('deleted');
  }, []);
  const resetClippy = useCallback(() => {
    if (clippyTimer.current) window.clearTimeout(clippyTimer.current);
    setClippyStatus('bin');
  }, []);
  const returnClippy = useCallback(() => {
    if (clippyStatus !== 'desktop') return;
    setClippyStatus('returning');
    unlockAchievement('clippy_returned');
    void play('empty');
    if (clippyTimer.current) window.clearTimeout(clippyTimer.current);
    clippyTimer.current = window.setTimeout(() => setClippyStatus('bin'), 1400);
  }, [clippyStatus, play, unlockAchievement]);
  const open = useCallback((kind: WindowKind, payload?: Record<string, unknown>, title?: string) => {
    manager.openWindow(kind, payload, title);
    const achievement = windowAchievements[kind];
    if (achievement) unlockAchievement(achievement);
  }, [manager.openWindow, unlockAchievement]);
  useEffect(() => {
    if (!started) return;
    const timer = window.setTimeout(() => { open('welcome'); unlockAchievement('booted'); }, 450);
    return () => window.clearTimeout(timer);
  }, [started]);
  useEffect(() => () => {
    if (achievementTimer.current) window.clearTimeout(achievementTimer.current);
    if (clippyTimer.current) window.clearTimeout(clippyTimer.current);
  }, []);
  useEffect(() => {
    const click = (event: PointerEvent) => {
      const control = (event.target as HTMLElement).closest('button, a, [role="button"]') as HTMLElement | null;
      if (control && !control.matches(':disabled') && !control.hasAttribute('data-xp-sound')) play('click');
    };
    window.addEventListener('pointerdown', click);
    return () => window.removeEventListener('pointerdown', click);
  }, [play]);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (blueScreen) { setBlueScreen(false); return; }
      const dialogKinds = new Set(['run', 'shutdown', 'message', 'display', 'winver']);
      const activeDialog = [...manager.windows].filter(win => !win.minimized && dialogKinds.has(win.kind)).sort((a, b) => b.z - a.z)[0];
      if (activeDialog) manager.closeWindow(activeDialog.id);
    };
    window.addEventListener('keydown', escape); return () => window.removeEventListener('keydown', escape);
  }, [blueScreen, manager.windows, manager.closeWindow]);
  const restart = useCallback(() => {
    unlockAchievement('restart');
    play('logoff'); manager.closeAll(); setPoweredOff(false); setStarted(false);
    window.setTimeout(() => play('startup'), 1800);
    window.setTimeout(() => setStarted(true), 3600);
  }, [manager.closeAll, play, unlockAchievement]);
  const shutDown = useCallback(() => { unlockAchievement('shutdown'); play('shutdown'); manager.closeAll(); window.setTimeout(() => setPoweredOff(true), 400); }, [manager.closeAll, play, unlockAchievement]);
  const openBrowser = useCallback((target?: BrowserTarget) => open('browser', target ? { target } : undefined), [open]);
  const notify = useCallback((title: string, message: string, type: 'info' | 'error' = 'info', withSound = true) => { if (withSound) play(type); manager.openWindow('message', { title, message, type }, title); }, [manager.openWindow, play]);
  const triggerBlueScreen = useCallback(() => { unlockAchievement('bsod'); play('critical'); setBlueScreen(true); }, [play, unlockAchievement]);
  const context = useMemo(() => ({
    settings, setSettings, play, open, openBrowser, notify, restart, shutDown, triggerBlueScreen,
    achievementProgress, unlockAchievement, clippyStatus, restoreClippy, returnClippy, discardClippy, resetClippy,
  }), [
    settings, setSettings, play, open, openBrowser, notify, restart, shutDown, triggerBlueScreen,
    achievementProgress, unlockAchievement, clippyStatus, restoreClippy, returnClippy, discardClippy, resetClippy,
  ]);

  if (poweredOff) return <main className="powered-off"><p>It is now safe to turn off your computer.</p><button onClick={() => { setPoweredOff(false); setStarted(false); play('startup'); window.setTimeout(() => setStarted(true), 3500); }}>Turn Portfolio XP back on</button></main>;
  if (!started) return <StartupSequence onComplete={completeStartup} onSkip={enterStartup} />;
  return <SystemContext.Provider value={context}>
    <div className={`xp-system theme-${settings.theme} pointer-${settings.pointer} ${settings.highContrast ? 'high-contrast' : ''}`} style={{ fontSize: `${settings.textScale * 13}px` }}>
      <Desktop />
      <ClippyAssistant />
      <WindowManager windows={manager.windows} close={manager.closeWindow} focus={manager.focusWindow} minimize={manager.minimizeWindow} maximize={manager.toggleMaximize} updateRect={manager.updateRect} />
      <Taskbar windows={manager.windows} toggleWindow={manager.taskbarToggle} showDesktop={manager.showDesktop} />
      {achievementToast && <button className="achievement-toast" onClick={() => { setAchievementToast(null); open('achievements'); }}><IconGlyph name="favorites" size={34} /><span><small>Achievement unlocked</small><b>{achievementById.get(achievementToast)?.title}</b></span></button>}
      {blueScreen && <div className="blue-screen" onClick={() => setBlueScreen(false)} role="button" tabIndex={0}><div><h1>:(</h1><p>A problem has been detected and Windows has been shut down to prevent damage to your sense of nostalgia.</p><p>PORTFOLIO_EXCEPTION_NOT_HANDLED</p><p>Technical information:<br />*** STOP: 0x000000XP (0xALISTAIR, 0xBISHOP)</p><small>Click anywhere or press Escape to return safely to the desktop.</small></div></div>}
    </div>
  </SystemContext.Provider>;
}
