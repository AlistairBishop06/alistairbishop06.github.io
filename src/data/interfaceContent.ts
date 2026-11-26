import { contentValue } from './publicContent';

export const defaultWelcomeCopy = {
  eyebrow: 'WELCOME TO',
  introduction: 'Computer Science student building interactive web, game and computer-vision systems.',
  prompt: 'Where would you like to start?',
  tip: 'Tip: double-click desktop icons to open them.',
  hire: { title: 'Recruiter Quick View', description: 'Experience, strengths and direct links' },
  projects: { title: 'Explore Project Case Studies', description: 'See all of my projects, learn their challenges, how I overcame them, and try interactive demos' },
  skills: { title: 'Skills & Technologies', description: 'Explore my skills and see where I put them to action' },
  cv: { title: 'View CV', description: 'Read, download, or print my professional CV' },
  contact: { title: 'Contact Me', description: 'Email, GitHub and LinkedIn' },
};

export const defaultContactCopy = {
  title: 'Contact Alistair',
  introduction: 'Questions, opportunities and interesting ideas are always welcome.',
  formTitle: 'Send a message',
};

export const defaultAppearance = {
  theme: 'luna' as 'luna' | 'olive' | 'silver',
  wallpaper: '',
};

export const welcomeCopy = contentValue('welcome', defaultWelcomeCopy);
export const contactCopy = contentValue('contact', defaultContactCopy);
export const appearance = contentValue('appearance', defaultAppearance);
