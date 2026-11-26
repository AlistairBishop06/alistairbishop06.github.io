import { contentValue } from './publicContent';

export const defaultSocialLinks = [
  { label: 'GitHub', url: 'https://www.github.com/alistairbishop06' },
  { label: 'LinkedIn', url: 'https://www.linkedin.com/in/alistairbishop1' },
];

export const socialLinks = contentValue('social', defaultSocialLinks);
