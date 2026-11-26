import { iconFiles } from '../components/common/IconGlyph';
import { defaultDesktopShortcuts } from './desktopContent';
import { wallpapers } from './wallpapers';

type Choice = { value: string; label: string };
type TextFormat = 'url' | 'asset' | 'image' | 'email' | 'repository' | 'username' | 'slug' | 'colour';

export type Field = { label: string; optional?: boolean } & (
  | { kind: 'text'; multiline?: boolean; format?: TextFormat; locked?: boolean; allowBlank?: boolean }
  | { kind: 'select'; options: Choice[] }
  | { kind: 'checkbox' }
  | { kind: 'object'; fields: Record<string, Field> }
  | { kind: 'list'; item: Field; fixed?: boolean; uniqueBy?: string | true }
);

export interface AdminSection {
  id: string;
  title: string;
  description: string;
  field: Field;
}

const text = (label: string, options: Partial<Extract<Field, { kind: 'text' }>> = {}): Field => ({ kind: 'text', label, ...options });
const long = (label: string): Field => text(label, { multiline: true });
const object = (label: string, fields: Record<string, Field>, optional = false): Field => ({ kind: 'object', label, fields, optional });
const list = (label: string, item: Field, options: Partial<Extract<Field, { kind: 'list' }>> = {}): Field => ({ kind: 'list', label, item, ...options });
const check = (label: string, optional = false): Field => ({ kind: 'checkbox', label, optional });
const choices = (label: string, values: string[]): Field => ({ kind: 'select', label, options: values.map(value => ({ value, label: value })) });
const icon = choices('Icon', Object.keys(iconFiles));
const link = object('Link', { label: text('Label'), url: text('URL', { format: 'url' }) });
const card = object('Card', { title: text('Title'), detail: long('Details') });
const group = object('Group', { title: text('Title'), introduction: text('Introduction', { multiline: true, optional: true }), items: list('Items', long('Item')) });
const welcomeShortcut = (label: string) => object(label, { title: text('Title'), description: long('Description') });

export const adminSections: AdminSection[] = [
  { id: 'profile', title: 'Profile & recruiter', description: 'Edit your About Me and recruiter quick view, including the interests list.', field: object('Profile', {
    name: text('Full name'), username: text('Profile username'), profileImage: text('Profile image path', { format: 'asset' }),
    headline: text('Headline'), university: text('University'), location: text('Location'), email: text('Email', { format: 'email' }),
    githubUsername: text('GitHub username', { format: 'username' }), portfolioUrl: text('Portfolio domain'),
    summary: long('Summary'), disciplines: list('Areas of focus', text('Area'), { uniqueBy: true }),
    recruiter: object('Recruiter quick view', {
      availability: long('Availability'), targetRoles: list('Roles of interest', text('Role')),
      strengths: list('Strengths', long('Strength'), { uniqueBy: true }),
      quickFacts: list('Quick facts', object('Fact', { label: text('Label'), value: text('Value') }), { uniqueBy: 'label' }),
    }),
    interests: list('Interests', object('Interest', { title: text('Title'), description: long('Description'), icon }), { uniqueBy: 'title' }),
  }) },
  { id: 'featured', title: 'Featured projects', description: 'Add public GitHub repository names, including forks. The order here is the order visitors see.', field:
    list('Featured repositories', text('Repository name', { format: 'repository' }), { uniqueBy: true }) },
  { id: 'projects', title: 'Project case studies', description: 'Add a repository by name and fill in only the fields you want to customise. The other fields still come from GitHub.', field:
    list('Project overrides', object('Project', {
      repository: text('Repository name', { format: 'repository' }),
      title: text('Title', { optional: true }), tagline: text('Short description', { optional: true }),
      summary: text('Overview summary', { multiline: true, optional: true }), role: text('Your role', { optional: true }),
      status: text('Status label', { optional: true }), accent: text('Accent colour (#RRGGBB)', { optional: true, format: 'colour' }),
      stack: list('Technologies', text('Technology'), { optional: true }),
      overview: list('Overview cards', card, { optional: true }),
      capabilities: list('Capabilities', group, { optional: true }),
      workflows: list('Workflows', group, { optional: true }),
      architecture: list('Architecture', group, { optional: true }),
      engineering: list('Engineering notes', group, { optional: true }),
      screenshots: list('Gallery', object('Screenshot', {
        src: text('Image URL or local asset path', { format: 'image' }), alt: text('Alternative text'), caption: text('Caption'),
      }), { optional: true }),
    }), { uniqueBy: 'repository' }) },
  { id: 'skills', title: 'Skills & tools', description: 'Manage skill groups, descriptions, proficiency and the signals that link skills to GitHub repositories.', field:
    list('Skill groups', object('Group', {
      id: text('Group ID', { format: 'slug' }), name: text('Name'), description: long('Description'), icon,
      items: list('Skills', object('Skill', {
        name: text('Name'), level: choices('Proficiency', ['Core skill', 'Proficient', 'Working knowledge']), description: long('Description'),
        signals: object('GitHub matching', {
          languages: list('Languages', text('Language'), { optional: true }),
          keywords: list('Keywords', text('Keyword'), { optional: true }),
          allRepositories: check('Match every repository', true),
        }, true),
      }), { uniqueBy: 'name' }),
    }), { uniqueBy: 'id' }) },
  { id: 'education', title: 'Education', description: 'Qualifications shown in About Me.', field:
    list('Education entries', object('Qualification', { qualification: text('Qualification'), institution: text('Institution'), period: text('Period'), details: long('Details') }), { uniqueBy: 'qualification' }) },
  { id: 'experience', title: 'Experience', description: 'Roles shown in About Me.', field:
    list('Experience entries', object('Role', { role: text('Role'), organisation: text('Organisation'), period: text('Period'), details: long('Details') }), { uniqueBy: 'role' }) },
  { id: 'social', title: 'Social links', description: 'Edit the links in Contact Me. Keep the labels GitHub and LinkedIn for the matching recruiter buttons.', field:
    list('Links', link, { uniqueBy: 'label' }) },
  { id: 'websites', title: 'Deployed websites', description: 'Customise the display name, description and featured flag for a deployment. The repository still needs a GitHub Website link.', field:
    list('Website overrides', object('Website', {
      name: text('Display name'), url: text('Deployment URL', { format: 'url' }),
      description: text('Description', { optional: true, multiline: true }),
      repository: text('GitHub repository URL', { optional: true, format: 'url' }),
      icon: text('Icon image URL or local asset path', { optional: true, format: 'image' }),
      featured: check('Feature this site', true),
    }), { uniqueBy: 'url' }) },
  { id: 'welcome', title: 'Welcome screen', description: 'Edit the introduction and descriptions for the shortcuts shown after boot.', field: object('Welcome screen', {
    eyebrow: text('Heading prefix'), introduction: long('Introduction'), prompt: text('Prompt'), tip: text('Desktop tip'),
    hire: welcomeShortcut('Recruiter shortcut'), projects: welcomeShortcut('Projects shortcut'), skills: welcomeShortcut('Skills shortcut'),
    cv: welcomeShortcut('CV shortcut'), contact: welcomeShortcut('Contact shortcut'),
  }) },
  { id: 'contact', title: 'Contact screen', description: 'Edit the introduction and form heading in Contact Me.', field: object('Contact screen', {
    title: text('Heading'), introduction: long('Introduction'), formTitle: text('Form heading'),
  }) },
  { id: 'desktop', title: 'Desktop shortcuts', description: 'Rename, reorder or hide existing shortcuts. You can also add shortcuts to installed apps.', field:
    list('Desktop shortcuts', object('Shortcut', {
      kind: choices('Application', [...defaultDesktopShortcuts.map(item => item.kind), 'documents', 'recent', 'control', 'display', 'cmd', 'run', 'mines', 'notepad', 'search', 'winver']),
      name: text('Display name'), icon, visible: check('Show on desktop'),
    }), { uniqueBy: 'kind' }) },
  { id: 'appearance', title: 'Default appearance', description: 'Choose what new visitors see. A browser that has saved Display Properties uses its own settings.', field: object('Appearance', {
    theme: choices('Colour scheme', ['luna', 'olive', 'silver']),
    wallpaper: { kind: 'select', label: 'Wallpaper', options: [{ value: '', label: 'Automatic (Bliss)' }, ...wallpapers.map(({ id, label }) => ({ value: id, label }))] },
  }) },
  { id: 'achievements', title: 'Achievements', description: 'Edit the titles, hints, descriptions and icons of installed achievements.', field:
    list('Achievements', object('Achievement', {
      id: text('Achievement ID', { locked: true }), title: text('Title'), description: long('Description'), hint: long('Hint'), icon,
    }), { fixed: true }) },
  { id: 'notes', title: 'Project notes', description: 'Edit the Markdown file visitors see in My Documents → Project Notes.', field:
    text('Project notes', { multiline: true, allowBlank: true }) },
];

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
  } catch { return false; }
}

function isAssetPath(value: string) {
  try {
    const decoded = decodeURIComponent(value);
    return /^\.\/assets\/[^\\?#\u0000-\u001f]+$/.test(decoded)
      && !decoded.slice(2).split('/').some(part => !part || part === '..' || part === '.');
  } catch { return false; }
}

const formats: Record<TextFormat, [test: (value: string) => boolean, hint: string]> = {
  url: [isHttpUrl, 'enter an HTTP or HTTPS URL'],
  asset: [isAssetPath, 'enter a path beginning with ./assets/'],
  image: [value => isAssetPath(value) || isHttpUrl(value), 'enter an HTTP/HTTPS URL or a path beginning with ./assets/'],
  email: [value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), 'enter a valid email address'],
  repository: [value => /^[a-z\d_.-]{1,100}$/i.test(value) && !['.', '..'].includes(value), 'enter a repository name without its owner or URL'],
  username: [value => /^[a-z\d][a-z\d-]{0,38}$/i.test(value), 'enter a GitHub username'],
  slug: [value => /^[a-z\d][a-z\d-]*$/i.test(value), 'use letters, digits and hyphens'],
  colour: [value => /^#[a-f\d]{6}$/i.test(value), 'use the format #RRGGBB'],
};

export function readField(field: Field, value: unknown, baseline?: unknown, path = field.label): unknown {
  const invalid = (detail: string): never => { throw new Error(`${path}: ${detail}.`); };
  if (value === undefined && field.optional) return undefined;
  if (field.kind === 'text') {
    if (typeof value !== 'string') return invalid('enter text');
    const normal = (field.multiline ? value : value.trim()).replace(/\u2014/g, '-');
    if (!normal.trim() && !field.optional && !field.allowBlank) return invalid('this field is required');
    if (normal.length > (field.multiline ? 24_000 : 1_000)) return invalid('text is too long');
    if (field.locked && normal !== baseline) return invalid('this field is read-only');
    if (normal && field.format && !formats[field.format][0](normal)) return invalid(formats[field.format][1]);
    return normal || (field.optional ? undefined : normal);
  }
  if (field.kind === 'checkbox') {
    if (typeof value !== 'boolean') return invalid('choose yes or no');
    return value;
  }
  if (field.kind === 'select') {
    if (!field.options.some(option => option.value === value)) return invalid('choose an available option');
    return value;
  }
  if (field.kind === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid('enter the fields for this section');
    const record = value as Record<string, unknown>;
    if (Object.keys(record).some(key => !Object.hasOwn(field.fields, key))) return invalid('contains an unknown field');
    return Object.fromEntries(Object.entries(field.fields).flatMap(([key, child]) => {
      const next = readField(child, Object.hasOwn(record, key) ? record[key] : undefined,
        (baseline as Record<string, unknown> | undefined)?.[key], `${path} / ${child.label}`);
      return next === undefined ? [] : [[key, next]];
    }));
  }
  if (!Array.isArray(value) || value.length > 200) return invalid('enter a list of up to 200 items');
  if (field.fixed && (!Array.isArray(baseline) || value.length !== baseline.length)) return invalid('the list of installed items is fixed');
  const items = value.map((item, i) => readField(field.item, item, Array.isArray(baseline) ? baseline[i] : undefined, `${path} / ${i + 1}`));
  if (field.uniqueBy) {
    const key = field.uniqueBy;
    const names = items.map(item => String(key === true ? item : (item as Record<string, unknown>)[key]).toLowerCase());
    if (new Set(names).size !== names.length) return invalid('remove duplicate entries');
  }
  return items;
}

export function readSection(section: AdminSection, value: unknown, baseline: unknown) {
  const result = readField(section.field, value, baseline);
  if (section.id === 'skills') {
    const groups = result as Array<{ id: string; items: Array<{ name: string }> }>;
    if (groups.some(group => group.id.toLowerCase() === 'all')) throw new Error('Skill groups: the ID "all" is reserved.');
    const names = groups.flatMap(group => group.items.map(skill => skill.name.toLowerCase()));
    if (new Set(names).size !== names.length) throw new Error('Skill names must be unique across groups.');
  }
  return result;
}
