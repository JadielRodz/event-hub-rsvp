import { DEFAULT_TEMPLATE_ID, TEMPLATES, getTemplate, getTemplates } from './templates';

describe('template registry', () => {
  it('keeps the four legacy designs as the single source of truth', () => {
    expect(getTemplates().map((template) => template.id)).toEqual([
      'shabby-chic',
      'modern-dark',
      'garden-party',
      'classic-formal',
    ]);
    expect(TEMPLATES['shabby-chic']).toMatchObject({
      name: 'Shabby Chic',
      description: 'Vintage floral design with pink stripes and elegant script fonts',
      colors: ['#b87878', '#f8e8e8', '#fef9f6'],
    });
    expect(TEMPLATES['modern-dark'].name).toBe('Modern Elegance');
    expect(TEMPLATES['garden-party'].colors[0]).toBe('#4a7c59');
    expect(TEMPLATES['classic-formal'].colors).toEqual(['#2c2c2c', '#ffffff', '#666666']);
    expect(DEFAULT_TEMPLATE_ID).toBe('shabby-chic');
    expect(getTemplate('missing').id).toBe('shabby-chic');
    expect(getTemplate(null).id).toBe('shabby-chic');
  });
});
