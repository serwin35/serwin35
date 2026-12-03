// CV content shared by the site components and scripts/build-cv-pdf.mjs.
// Edit the JSON files, not the components, so the site and the PDF stay in sync.
import experienceData from './experience.json';
import languagesData from './languages.json';
import portfolioData from './portfolio.json';
import skillsData from './skills.json';

export interface ExperienceItem {
  periodKey: string;
  title: string;
  company: string;
  descriptionKey: string;
  tags: string[];
  current?: boolean;
  accent?: string;
}

export type SkillWeight = 'primary' | 'secondary' | 'tertiary';

export interface SkillCategory {
  nameKey: string;
  icon: string;
  accentColor: string;
  skills: { name: string; weight: SkillWeight }[];
}

export type ProjectStatus = 'live' | 'private' | 'wip';

export interface Project {
  title: string;
  descriptionKey: string;
  projectUrl?: string;
  tags: string[];
  status: ProjectStatus;
  gradient: string;
  /** Listed under "Selected projects" in the generated PDF CV. */
  showInPdf?: boolean;
}

export interface Language {
  nameKey: string;
  level: string;
  proficiency: number;
  flag: string;
  cefrDesc: string;
  accent: string;
}

export const experiences: ExperienceItem[] = experienceData;
export const skillCategories = skillsData as SkillCategory[];
export const projects = portfolioData as Project[];
export const languages: Language[] = languagesData;
