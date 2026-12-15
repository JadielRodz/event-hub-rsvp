export interface InvitationTemplate {
  id: string;
  name: string;
  description: string;
  preview: string;
  colors: [string, string, string];
}

export const TEMPLATES: Record<string, InvitationTemplate> = {
  'shabby-chic': {
    id: 'shabby-chic',
    name: 'Shabby Chic',
    description: 'Vintage floral design with pink stripes and elegant script fonts',
    preview: 'Soft pinks, florals, oval frames',
    colors: ['#b87878', '#f8e8e8', '#fef9f6'],
  },
  'modern-dark': {
    id: 'modern-dark',
    name: 'Modern Elegance',
    description: 'Sleek dark theme with gold accents and contemporary styling',
    preview: 'Dark background, gold details',
    colors: ['#1a1a2e', '#d4af37', '#16213e'],
  },
  'garden-party': {
    id: 'garden-party',
    name: 'Garden Party',
    description: 'Fresh green botanical design with nature-inspired elements',
    preview: 'Greens, botanicals, natural',
    colors: ['#4a7c59', '#e8f5e9', '#2d5a3d'],
  },
  'classic-formal': {
    id: 'classic-formal',
    name: 'Classic Formal',
    description: 'Timeless black and white design with traditional elegance',
    preview: 'Black, white, serif fonts',
    colors: ['#2c2c2c', '#ffffff', '#666666'],
  },
};

export const DEFAULT_TEMPLATE_ID = 'shabby-chic';

export function getTemplates(): InvitationTemplate[] {
  return Object.values(TEMPLATES);
}

export function getTemplate(templateId: string | null | undefined): InvitationTemplate {
  if (templateId && TEMPLATES[templateId]) return TEMPLATES[templateId];
  return TEMPLATES[DEFAULT_TEMPLATE_ID];
}

export function templateClass(templateId: string | null | undefined): string {
  const id =
    templateId && (TEMPLATES[templateId] || templateId === 'custom')
      ? templateId
      : DEFAULT_TEMPLATE_ID;
  return `template-${id}`;
}
