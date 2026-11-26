import { defaultProfile } from './profile';
import { defaultFeaturedProjects } from './featuredProjects';
import { defaultSkillGroups } from './skills';
import { defaultEducation } from './education';
import { defaultExperience } from './experience';
import { defaultSocialLinks } from './socialLinks';
import { defaultDeployedWebsites } from './deployedWebsites';
import { defaultDesktopShortcuts } from './desktopContent';
import { defaultAppearance, defaultContactCopy, defaultWelcomeCopy } from './interfaceContent';
import { defaultAchievementCopy } from './achievements';

export const adminDefaults: Record<string, unknown> = {
  profile: defaultProfile,
  featured: defaultFeaturedProjects,
  projects: [],
  skills: defaultSkillGroups,
  education: defaultEducation,
  experience: defaultExperience,
  social: defaultSocialLinks,
  websites: defaultDeployedWebsites,
  welcome: defaultWelcomeCopy,
  contact: defaultContactCopy,
  desktop: defaultDesktopShortcuts,
  appearance: defaultAppearance,
  achievements: defaultAchievementCopy,
};
