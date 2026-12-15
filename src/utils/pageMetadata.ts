import { useEffect } from 'react';

const DEFAULT_TITLE = 'PathCraft Learning — Personalized Learning Roadmaps';
const DEFAULT_DESCRIPTION =
  'Turn skill goals or academic syllabi into structured, personalized learning journeys with lessons, assessments, and contextual AI tutoring.';

export function usePageMetadata(title: string, description: string) {
  useEffect(() => {
    const descriptionElement = document.querySelector<HTMLMetaElement>('meta[name="description"]');

    document.title = title;
    if (descriptionElement) descriptionElement.content = description;

    return () => {
      document.title = DEFAULT_TITLE;
      if (descriptionElement) descriptionElement.content = DEFAULT_DESCRIPTION;
    };
  }, [description, title]);
}
