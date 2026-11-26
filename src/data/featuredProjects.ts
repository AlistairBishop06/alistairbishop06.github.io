import { contentValue } from './publicContent';

/**
 * Default featured order when no order has been saved through Admin.
 *
 * Add a GitHub repository name, remove one, or drag the lines into a new order.
 * Names are case-insensitive.
 */
export const defaultFeaturedProjects: string[] = [
  'frametop-hands-only',
  'YoutubeShort-Ranked-Video-Maker',
  'Chaos-Chess',
  'World-Generator-and-Explorer',
];

export const featuredProjects = contentValue('featured', defaultFeaturedProjects);
export const featuredProjectNames = new Set(featuredProjects.map(name => name.toLowerCase()));

export function featuredProjectRank(repositoryName: string) {
  const index = featuredProjects.findIndex(name => name.toLowerCase() === repositoryName.toLowerCase());
  return index < 0 ? undefined : index;
}
