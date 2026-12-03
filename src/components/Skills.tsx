import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { skillCategories } from '../data/cv';

const weightStyle: Record<string, { opacity: number; scale: string }> = {
  primary: { opacity: 1, scale: 'text-sm' },
  secondary: { opacity: 0.75, scale: 'text-xs' },
  tertiary: { opacity: 0.5, scale: 'text-xs' },
};

export default function Skills() {
  const { t } = useTranslation();

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-100px' }}
      transition={{ duration: 0.5 }}
      className="text-[var(--color-text-primary)]"
    >
      <h2 className="section-title">
        {t('Skills')} <span>.</span>
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {skillCategories.map((category, catIdx) => (
          <motion.div
            key={catIdx}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ delay: catIdx * 0.06, duration: 0.45 }}
            className="glass-card p-5 group"
          >
            {/* Header */}
            <div className="flex items-center gap-2.5 mb-4">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-mono font-bold shrink-0"
                style={{
                  background: `${category.accentColor}15`,
                  border: `1px solid ${category.accentColor}30`,
                  color: category.accentColor,
                }}
              >
                {category.icon}
              </div>
              <h3
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {t(category.nameKey)}
              </h3>
            </div>

            {/* Skill pills */}
            <div className="flex flex-wrap gap-2">
              {category.skills.map((skill) => {
                const ws = weightStyle[skill.weight];
                return (
                  <span
                    key={skill.name}
                    className={`skill-pill ${skill.weight === 'primary' ? 'primary' : skill.weight === 'secondary' ? 'secondary' : ''} ${ws.scale}`}
                    style={{ opacity: ws.opacity }}
                  >
                    {skill.name}
                  </span>
                );
              })}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Legend */}
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ delay: 0.6 }}
        className="mt-6 flex flex-wrap items-center gap-3 sm:gap-6 text-xs"
        style={{ color: 'var(--color-text-muted)' }}
      >
        <span className="flex items-center gap-2">
          <span className="skill-pill primary text-xs">Primary</span>
          Core expertise
        </span>
        <span className="flex items-center gap-2">
          <span
            className="skill-pill secondary text-xs"
            style={{ opacity: 0.75 }}
          >
            Secondary
          </span>
          Proficient
        </span>
        <span className="flex items-center gap-2">
          <span className="skill-pill text-xs" style={{ opacity: 0.5 }}>
            Tertiary
          </span>
          Familiar
        </span>
      </motion.div>
    </motion.div>
  );
}
