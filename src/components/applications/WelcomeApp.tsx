import { profile } from '../../data/profile';
import { useSystem } from '../../context/SystemContext';
import { IconGlyph } from '../common/IconGlyph';
import { welcomeCopy } from '../../data/interfaceContent';

const shortcuts = [
  { kind: 'hire', icon: 'contact' },
  { kind: 'projects', icon: 'folder' },
  { kind: 'skills', icon: 'skills' },
  { kind: 'cv', icon: 'cv' },
  { kind: 'contact', icon: 'contact' },
] as const;

export function WelcomeApp({ close }: { close: () => void }) {
  const { open } = useSystem();

  return <div className="welcome-app app-fill">
    <header>
      <img src={profile.profileImage} alt={`${profile.name} profile`} />
      <div><small>{welcomeCopy.eyebrow}</small><h1>{profile.name}'s Portfolio</h1><p>{welcomeCopy.introduction}</p></div>
    </header>
    <div className="welcome-intro">
      <h2>{welcomeCopy.prompt}</h2>
    </div>
    <div className="welcome-actions">
      {shortcuts.map(({ kind, icon }) => <button key={kind} className={kind === 'hire' ? 'featured' : undefined} onClick={() => open(kind)}>
        <IconGlyph name={icon} size={kind === 'hire' ? 39 : 36} /><span><b>{welcomeCopy[kind].title}</b><small>{welcomeCopy[kind].description}</small></span>
      </button>)}
    </div>
    <footer><span><IconGlyph name="info" size={18} /> {welcomeCopy.tip}</span><div><button onClick={() => open('achievements')}>Achievements</button><button onClick={close}>Close</button></div></footer>
  </div>;
}
