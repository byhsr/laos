import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import type { ModelConfig } from '../../types';
import { ModelsView } from './ModelsView';
import { ProvidersView } from './ProvidersView';
import { UpdatePrompt } from '../ui/UpdatePrompt';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { FIELD_LABEL_CLS, GROUP_LABEL_CLS, INPUT_CLS } from '../ui/Input';
import { Select } from '../ui/Select';
import { toast } from '../../hooks/useToast';
import { appVersion, checkForUpdate, getAppSettings, getIdentity, setIdentity, setRunInBackground, setLaunchAtLogin, setAutonomy, setLiveWidgets, setDesktopNotifications, setVoiceHotkey, setVoiceTtsMode, type Identity, type UpdateInfo } from '../../runtime';
import { Checkbox } from '../ui/Checkbox';
import { useWidgets } from '../../hooks/useWidgets';
import { HotkeyField, prettyAccelerator } from '../ui/HotkeyField';
import { saveTtsPrefs, ttsPrefs } from '../../voice/tts';
import { useVoice } from '../../hooks/useVoice';
import { THEMES, activeTheme, applyTheme, type ThemeKey } from '../../theme';
import { useGlass, GLASS_TINT_STOPS, readBackgroundImage } from '../../hooks/useGlass';
import { useThemeColors, COLOR_TOKENS, type ColorToken } from '../../hooks/useThemeColors';
import { Slider } from '../ui/Slider';
import { ColorField } from '../ui/ColorField';
import { Section } from '../ui/Section';

// The zone every reminder and due date is resolved in. IST leads because it's the
// default; WebView2 exposes the full IANA set, and the fallback covers older engines.
const TIMEZONE_FALLBACK = ['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney', 'Europe/London', 'Europe/Berlin', 'Europe/Paris', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'UTC'];
const TIMEZONES: string[] = (() => {
  const supported = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('timeZone');
  const all = supported && supported.length ? supported : TIMEZONE_FALLBACK;
  return ['Asia/Kolkata', ...all.filter((z) => z !== 'Asia/Kolkata')];
})();

// Each settings subsection is its own entry in the side pane. The right column
// shows the one that's selected; the window never grows a wall of scroll.
type SettingsSection =
  | 'theme' | 'colours' | 'glass' | 'identity' | 'autonomy' | 'voice'
  | 'notifications' | 'widgets' | 'background' | 'updates' | 'app' | 'models' | 'providers';

const SECTIONS: { key: SettingsSection; label: string }[] = [
  { key: 'theme', label: 'theme' },
  { key: 'colours', label: 'colours' },
  { key: 'glass', label: 'glass' },
  { key: 'identity', label: 'you & assistant' },
  { key: 'autonomy', label: 'autonomy' },
  { key: 'voice', label: 'voice' },
  { key: 'notifications', label: 'notifications' },
  { key: 'widgets', label: 'live widgets' },
  { key: 'background', label: 'background' },
  { key: 'updates', label: 'updates' },
  { key: 'app', label: 'app' },
  { key: 'models', label: 'models' },
  { key: 'providers', label: 'providers' },
];

const NAV_ROW = (active: boolean) =>
  `focus-ring mb-0.5 flex w-full cursor-pointer items-center rounded-lg border px-2.5 py-1.5 text-left font-mono text-[11px] lowercase transition-colors ${
    active ? 'border-border bg-background text-foreground' : 'border-transparent text-muted hover:bg-background hover:text-foreground'
  }`;

export function SettingsView({ models, onRerunOnboarding, onAddModel, onEditModel, onDeleteModel }: {
  models: ModelConfig[]; onRerunOnboarding: () => void;
  onAddModel: () => void; onEditModel: (m: ModelConfig) => void; onDeleteModel: (id: string) => Promise<void>;
}) {
  const [section, setSection] = useState<SettingsSection>('theme');
  const [version, setVersion] = useState('');
  const [checking, setChecking] = useState(false);
  const [found, setFound] = useState<UpdateInfo | null>(null);
  const [theme, setTheme] = useState<ThemeKey>(activeTheme);
  const [bg, setBg] = useState(true);
  const [login, setLogin] = useState(false);
  const [autonomy, setAutonomyOn] = useState(true);
  const [notify, setNotify] = useState(true);
  const [liveWidgets, setLiveWidgetsOn] = useState(true);
  const [hotkey, setHotkey] = useState('CommandOrControl+Shift+Space');
  const [ttsMode, setTtsModeState] = useState<'auto' | 'system' | 'provider'>('auto');
  const [sysVoices, setSysVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [ttsVoice, setTtsVoice] = useState(ttsPrefs().voice);
  const [ttsRate, setTtsRate] = useState(ttsPrefs().rate);
  const [who, setWho] = useState<Identity>({ userName: '', botName: '', persona: '', tone: '', timezone: '', verbosity: 0 });
  const glassImage = useGlass((s) => s.image);
  const glassBlur = useGlass((s) => s.blur);
  const glassTint = useGlass((s) => s.tint);
  const setGlassImage = useGlass((s) => s.setImage);
  const setGlassBlur = useGlass((s) => s.setBlur);
  const setGlassTint = useGlass((s) => s.setTint);
  const glassFileRef = useRef<HTMLInputElement>(null);
  const colorOverrides = useThemeColors((s) => s.overrides);
  const setThemeColor = useThemeColors((s) => s.setColor);
  const resetThemeColors = useThemeColors((s) => s.resetTheme);
  const themeColours = colorOverrides[theme] ?? {};
  const colourCount = Object.keys(themeColours).length;
  const colourSummary = colourCount ? `${colourCount} overridden` : 'theme defaults';

  useEffect(() => { appVersion().then(setVersion); }, []);
  useEffect(() => {
    getAppSettings().then((s) => {
      setBg(s.runInBackground); setLogin(s.launchAtLogin); setAutonomyOn(s.autonomy);
      setNotify(s.desktopNotifications); setHotkey(s.voiceHotkey);
      setLiveWidgetsOn(s.liveWidgets);
      useWidgets.getState().setLiveEnabled(s.liveWidgets);
      setTtsModeState((s.voiceTtsMode as 'auto' | 'system' | 'provider') ?? 'auto');
    });
  }, []);
  useEffect(() => { getIdentity().then(setWho); }, []);

  // The list of installed system voices arrives asynchronously in WebView2.
  useEffect(() => {
    if (typeof speechSynthesis === 'undefined') return;
    const load = () => setSysVoices(speechSynthesis.getVoices());
    load();
    speechSynthesis.addEventListener('voiceschanged', load);
    return () => speechSynthesis.removeEventListener('voiceschanged', load);
  }, []);

  const saveWho = async () => {
    try { await setIdentity(who); toast('saved', 'success'); }
    catch (e) { toast(typeof e === 'string' ? e : 'could not save', 'error'); }
  };

  const toggleBg = async (next: boolean) => {
    setBg(next);
    try {
      await setRunInBackground(next);
      toast(next ? 'keeps running in the tray' : 'closing the window will quit', 'success');
    } catch (e) { setBg(!next); toast(typeof e === 'string' ? e : 'could not save', 'error'); }
  };

  const toggleLogin = async (next: boolean) => {
    setLogin(next);
    try {
      await setLaunchAtLogin(next);
      toast(next ? 'will launch at login' : 'removed from startup', 'success');
    } catch (e) { setLogin(!next); toast(typeof e === 'string' ? e : 'could not update startup', 'error'); }
  };

  const toggleAutonomy = async (next: boolean) => {
    setAutonomyOn(next);
    try {
      await setAutonomy(next);
      toast(next ? 'autonomous — no per-action approval' : 'will ask before state-changing actions', 'success');
    } catch (e) { setAutonomyOn(!next); toast(typeof e === 'string' ? e : 'could not save', 'error'); }
  };

  const toggleNotify = async (next: boolean) => {
    setNotify(next);
    try {
      await setDesktopNotifications(next);
      toast(next ? 'desktop notifications on' : 'desktop notifications off', 'success');
    } catch (e) { setNotify(!next); toast(typeof e === 'string' ? e : 'could not save', 'error'); }
  };

  const toggleLiveWidgets = async (next: boolean) => {
    setLiveWidgetsOn(next);
    useWidgets.getState().setLiveEnabled(next);
    try {
      await setLiveWidgets(next);
      toast(next ? 'agents may reply with live widgets' : 'widgets render as plain code', 'success');
    } catch (e) { setLiveWidgetsOn(!next); useWidgets.getState().setLiveEnabled(!next); toast(typeof e === 'string' ? e : 'could not save', 'error'); }
  };

  // The backend parses and registers the accelerator; a clash comes back as an
  // error and the previous shortcut is restored.
  const saveHotkey = async (next: string) => {
    const prev = hotkey;
    setHotkey(next);
    try {
      await setVoiceHotkey(next);
      toast(next ? `voice hotkey · ${prettyAccelerator(next)}` : 'voice hotkey disabled', 'success');
    } catch (e) { setHotkey(prev); toast(typeof e === 'string' ? e : 'could not set the hotkey', 'error'); }
  };

  const pickTtsMode = async (mode: 'auto' | 'system' | 'provider') => {
    const prev = ttsMode;
    setTtsModeState(mode);
    useVoice.getState().setTtsMode(mode);
    try { await setVoiceTtsMode(mode); }
    catch { setTtsModeState(prev); useVoice.getState().setTtsMode(prev); toast('could not save', 'error'); }
  };

  const pickSystemVoice = (name: string) => { setTtsVoice(name); saveTtsPrefs({ voice: name }); };
  const pickRate = (rate: number) => { setTtsRate(rate); saveTtsPrefs({ rate }); };

  const pickTheme = (key: ThemeKey) => {
    applyTheme(key);
    setTheme(key);
  };

  // The colour painted right now for a token — the theme default, or the
  // override if one is set (the swatch only falls back to this when unset).
  const resolvedColour = (token: ColorToken) =>
    getComputedStyle(document.documentElement).getPropertyValue(`--color-${token}`).trim() || 'transparent';

  const pickGlassImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast('that is not an image', 'error'); return; }
    try { setGlassImage(await readBackgroundImage(file)); }
    catch { toast('could not read that image', 'error'); }
  };

  const checkUpdates = async () => {
    setChecking(true);
    try {
      const u = await checkForUpdate();
      if (u) setFound(u);
      else toast('you are on the latest version', 'success');
    } catch (e) {
      toast(typeof e === 'string' ? e : 'could not check for updates', 'error');
    } finally {
      setChecking(false);
    }
  };

  // Glass is only meaningful for the glass theme, so its entry hides otherwise.
  const sections = SECTIONS.filter((s) => s.key !== 'glass' || theme === 'glass');
  const current = sections.some((s) => s.key === section) ? section : 'theme';

  const content = (() => {
    switch (current) {
      case 'theme':
        return (
          <Card className="hover:bg-surface">
            <h3 className="m-0 font-mono text-xs lowercase text-foreground">theme</h3>
            <p className="mt-1 mb-4 text-[12px] leading-[1.65] text-muted">Local-first agent workspace. Runs are recorded locally; agents are isolated per home directory.</p>
            <div className="flex flex-wrap gap-2.5">
              {THEMES.map((t) => (
                <button
                  key={t.key}
                  onClick={() => pickTheme(t.key)}
                  aria-pressed={theme === t.key}
                  className={`focus-ring w-[128px] cursor-pointer rounded-lg border p-2 text-left transition-colors ${
                    theme === t.key ? 'border-foreground/40' : 'border-border hover:border-foreground/30'
                  }`}
                >
                  {/* Swatch drawn from the theme registry — the only place the
                      non-active themes' colours exist. */}
                  <span className="mb-2 block h-10 w-full overflow-hidden rounded border" style={{ background: t.background, borderColor: t.border }}>
                    <span className="mt-2 ml-2 block h-4 w-16 rounded-sm" style={{ background: t.surface, border: `1px solid ${t.border}` }} />
                  </span>
                  <b className="font-mono text-[10px] text-muted">{t.key}</b>
                </button>
              ))}
            </div>
          </Card>
        );

      case 'colours':
        return (
          <Card className="hover:bg-surface">
            <div className="flex items-start justify-between gap-2">
              <h3 className="m-0 font-mono text-xs lowercase text-foreground">colours</h3>
              {Object.keys(themeColours).length > 0 && (
                <button
                  type="button"
                  onClick={() => resetThemeColors(theme)}
                  className="shrink-0 cursor-pointer font-mono text-[10px] text-muted transition-colors hover:text-foreground"
                >
                  reset all
                </button>
              )}
            </div>
            <p className="mt-1 mb-1 text-[12px] leading-[1.65] text-muted">
              Recolour the <b className="font-mono text-[11px] text-foreground">{theme}</b> theme. Each theme keeps its own overrides, so paper and glass can differ — in glass a colour retints the frost rather than replacing it.
            </p>
            <Section title="custom" summary={colourSummary}>
              <div className="grid gap-1.5">
                {COLOR_TOKENS.map((t) => (
                  <ColorField
                    key={t.key}
                    label={t.label}
                    resolved={resolvedColour(t.key)}
                    value={themeColours[t.key] ?? ''}
                    onChange={(v) => setThemeColor(theme, t.key, v)}
                    onReset={() => setThemeColor(theme, t.key, '')}
                  />
                ))}
              </div>
            </Section>
          </Card>
        );

      case 'glass':
        return (
          <Card className="hover:bg-surface">
            <h3 className="m-0 font-mono text-xs lowercase text-foreground">glass</h3>
            <p className="mt-1 mb-3.5 text-[12px] leading-[1.65] text-muted">
              How the glass theme looks — a backdrop image behind the frost, and how heavy the frost reads.
            </p>
            <div className="grid gap-3">
              <div>
                <span className={FIELD_LABEL_CLS}>backdrop image</span>
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className="h-10 w-16 shrink-0 rounded border border-border bg-background bg-cover bg-center"
                    style={glassImage ? { backgroundImage: `url("${glassImage}")` } : undefined}
                  />
                  <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-muted">
                    {glassImage ? (glassImage.startsWith('data:') ? 'uploaded image' : glassImage) : 'the built-in backdrop'}
                  </span>
                  <input ref={glassFileRef} type="file" accept="image/*" className="hidden" onChange={pickGlassImage} />
                  <Button onClick={() => glassFileRef.current?.click()}>choose</Button>
                  {glassImage && <Button onClick={() => setGlassImage('')}>clear</Button>}
                </div>
              </div>

              <div>
                <span className={FIELD_LABEL_CLS}>frost</span>
                <Slider percent value={glassBlur} ariaLabel="frost" onChange={setGlassBlur} />
              </div>

              <div>
                <span className={FIELD_LABEL_CLS}>tint</span>
                <Slider value={String(glassTint)} stops={GLASS_TINT_STOPS} ariaLabel="tint" onChange={(v) => setGlassTint(Number(v))} />
              </div>
            </div>
          </Card>
        );

      case 'identity':
        return (
          <Card className="hover:bg-surface">
            <h3 className="m-0 font-mono text-xs lowercase text-foreground">you &amp; your assistant</h3>
            <p className="mt-1 mb-3.5 text-[12px] leading-[1.65] text-muted">
              Who the assistant is and who it's talking to — injected into every chat prompt.
            </p>
            <div className="grid gap-2">
              <label className="flex items-center gap-3">
                <span className={`${GROUP_LABEL_CLS} w-[92px] shrink-0`}>your name</span>
                <input value={who.userName} onChange={(e) => setWho({ ...who, userName: e.target.value })} placeholder="what it calls you" className={`${INPUT_CLS} min-w-0 flex-1`} />
              </label>
              <label className="flex items-center gap-3">
                <span className={`${GROUP_LABEL_CLS} w-[92px] shrink-0`}>bot name</span>
                <input value={who.botName} onChange={(e) => setWho({ ...who, botName: e.target.value })} placeholder="what it calls itself" className={`${INPUT_CLS} min-w-0 flex-1`} />
              </label>
              <label className="flex items-center gap-3">
                <span className={`${GROUP_LABEL_CLS} w-[92px] shrink-0`}>persona</span>
                <input value={who.persona} onChange={(e) => setWho({ ...who, persona: e.target.value })} placeholder="kind, warm, a bit witty…" className={`${INPUT_CLS} min-w-0 flex-1`} />
              </label>
              <label className="flex items-center gap-3">
                <span className={`${GROUP_LABEL_CLS} w-[92px] shrink-0`}>tone</span>
                <div className="w-[140px]">
                  <Select
                    value={who.tone}
                    options={[
                      { value: '', label: 'default' },
                      { value: 'short', label: 'short' },
                      { value: 'detailed', label: 'detailed' },
                      { value: 'witty', label: 'witty' },
                    ]}
                    onChange={(v) => setWho({ ...who, tone: v })}
                  />
                </div>
              </label>
              <label className="flex items-center gap-3">
                <span className={`${GROUP_LABEL_CLS} w-[92px] shrink-0`}>timezone</span>
                <div className="w-[220px]">
                  <Select
                    value={who.timezone}
                    options={TIMEZONES.map((z) => ({ value: z, label: z }))}
                    onChange={(v) => setWho({ ...who, timezone: v })}
                  />
                </div>
              </label>
            </div>
            <div className="mt-4"><Button variant="primary" onClick={() => void saveWho()}>save</Button></div>
          </Card>
        );

      case 'autonomy':
        return (
          <Card className="hover:bg-surface">
            <h3 className="m-0 font-mono text-xs lowercase text-foreground">autonomy</h3>
            <p className="mt-1 mb-3.5 text-[12px] leading-[1.65] text-muted">
              Let agents run state-changing tools (commands, file writes, delegating) without stopping for the approval popup.
            </p>
            <Checkbox checked={autonomy} onChange={toggleAutonomy} label="autonomous — don't ask before each action" />
          </Card>
        );

      case 'voice':
        return (
          <Card className="hover:bg-surface">
            <h3 className="m-0 font-mono text-xs lowercase text-foreground">voice</h3>
            <p className="mt-1 mb-3.5 text-[12px] leading-[1.65] text-muted">
              Hands-free conversation: press the hotkey, speak, and the reply is spoken back. It works anywhere —
              even when the window is hidden in the tray.
            </p>
            <div className="grid gap-3">
              <div>
                <span className={FIELD_LABEL_CLS}>hotkey</span>
                <HotkeyField value={hotkey} onChange={(v) => void saveHotkey(v)} />
                <p className="mt-1.5 mb-0 font-mono text-[10px] leading-relaxed text-muted">
                  Click and press the chord. Disable it to use only the microphone button in the topbar.
                </p>
              </div>

              <div>
                <span className={FIELD_LABEL_CLS}>speak replies with</span>
                <div className="max-w-[280px]">
                  <Select
                    value={ttsMode}
                    options={[
                      { value: 'auto', label: 'auto — provider if set, else system' },
                      { value: 'system', label: 'system voices' },
                      { value: 'provider', label: 'provider tts model' },
                    ]}
                    onChange={(v) => void pickTtsMode(v as 'auto' | 'system' | 'provider')}
                  />
                </div>
              </div>

              {ttsMode !== 'provider' && (
                <>
                  <div>
                    <span className={FIELD_LABEL_CLS}>system voice</span>
                    <div className="max-w-[320px]">
                      <Select
                        value={ttsVoice}
                        options={[{ value: '', label: 'default' }, ...sysVoices.map((v) => ({ value: v.name, label: `${v.name} (${v.lang})` }))]}
                        onChange={pickSystemVoice}
                      />
                    </div>
                  </div>
                  <div>
                    <span className={FIELD_LABEL_CLS}>rate</span>
                    <div className="max-w-[320px]">
                      <Slider percent value={Math.round(ttsRate * 100)} ariaLabel="speech rate" onChange={(v) => pickRate(v / 100)} />
                    </div>
                  </div>
                </>
              )}

              <p className="m-0 font-mono text-[10px] leading-relaxed text-muted">
                {(() => {
                  const stt = models.find((m) => m.enabled && (m.kind === 'stt' || /whisper|transcribe/i.test(m.model)));
                  const tts = models.find((m) => m.enabled && m.kind === 'tts');
                  const hear = stt ? `hears through ${stt.label || stt.model}` : 'no speech-to-text model — add an OpenAI/Groq whisper model (type stt) in the models tab';
                  const talk = tts ? `speaks through ${tts.label || tts.model}` : 'no tts model, so system voices are used';
                  return `${hear}; ${talk}.`;
                })()}
              </p>
            </div>
          </Card>
        );

      case 'notifications':
        return (
          <Card className="hover:bg-surface">
            <h3 className="m-0 font-mono text-xs lowercase text-foreground">notifications</h3>
            <p className="mt-1 mb-3.5 text-[12px] leading-[1.65] text-muted">
              OS toasts for reminders and habits, new insights, and agent or task completions — shown when the app
              isn't in front.
            </p>
            <Checkbox checked={notify} onChange={toggleNotify} label="desktop notifications" />
          </Card>
        );

      case 'widgets':
        return (
          <Card className="hover:bg-surface">
            <h3 className="m-0 font-mono text-xs lowercase text-foreground">live widgets</h3>
            <p className="mt-1 mb-3.5 text-[12px] leading-[1.65] text-muted">
              Let agents answer with UI — charts, infographics, mini tools — rendered inline in a sandboxed frame and
              pinnable to the canvas. Off falls back to plain text.
            </p>
            <Checkbox checked={liveWidgets} onChange={toggleLiveWidgets} label="agents may reply with live widgets" />
          </Card>
        );

      case 'background':
        return (
          <Card className="hover:bg-surface">
            <h3 className="m-0 font-mono text-xs lowercase text-foreground">background</h3>
            <p className="mt-1 mb-3.5 text-[12px] leading-[1.65] text-muted">
              Keep the app running in the system tray so the Telegram bots keep polling when the window is closed.
            </p>
            <div className="grid gap-2.5">
              <Checkbox checked={bg} onChange={toggleBg} label="keep running in the tray (closing hides the window)" />
              <Checkbox checked={login} onChange={toggleLogin} label="launch at login" />
            </div>
          </Card>
        );

      case 'updates':
        return (
          <Card className="hover:bg-surface">
            <h3 className="m-0 font-mono text-xs lowercase text-foreground">updates</h3>
            <p className="mt-1 mb-3.5 text-[12px] leading-[1.65] text-muted">
              {version ? `Installed version ${version}. ` : ''}Signed builds update in place from GitHub Releases.
            </p>
            <Button variant="primary" icon={<RefreshCw size={13} className={checking ? 'animate-spin' : ''} />} onClick={checkUpdates} disabled={checking}>
              {checking ? 'checking…' : 'check for updates'}
            </Button>
          </Card>
        );

      case 'app':
        return (
          <Card className="hover:bg-surface">
            <h3 className="m-0 font-mono text-xs lowercase text-foreground">app</h3>
            <p className="mt-1 mb-3.5 text-[12px] leading-[1.65] text-muted">Run the first-run setup again to re-name the lead agent and re-pick its model.</p>
            <Button icon={<Sparkles size={12} />} onClick={onRerunOnboarding}>re-run onboarding</Button>
          </Card>
        );

      case 'models':
        return <ModelsView models={models} onAdd={onAddModel} onEdit={onEditModel} onDelete={onDeleteModel} />;

      case 'providers':
        return <ProvidersView />;
    }
  })();

  return (
    <div className="flex h-full min-h-0">
      <nav aria-label="settings sections" className="flex w-[168px] shrink-0 flex-col overflow-y-auto overscroll-contain border-r border-border px-2 py-2">
        {sections.map((s) => (
          <button key={s.key} type="button" className={`${NAV_ROW(current === s.key)} cursor-pointer`} onClick={() => setSection(s.key)}>
            {s.label}
          </button>
        ))}
      </nav>

      <div className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain p-4">
        <div className="mx-auto w-full max-w-[720px]">{content}</div>
      </div>

      {found && <UpdatePrompt info={found} onDismiss={() => setFound(null)} />}
    </div>
  );
}
