export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface RouteLocation {
  pathname: string;
  search: string;
  state: unknown;
}

interface LearningNavigationContext {
  roadmap: { id: string; title: string };
  topic: { id: string; title: string };
  activeSubtopicTitle?: string | null;
}

export interface RouteNavigation {
  backTo: string | null;
  backLabel: string;
  backIconOnly?: boolean;
  breadcrumbs: BreadcrumbItem[];
}

export function resolveSafeReturnRoute(value: unknown, fallback: string): string {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\')
  ) {
    return fallback;
  }
  return value;
}

export function isRouteWithinPath(route: string, basePath: string): boolean {
  const pathname = route.split(/[?#]/, 1)[0];
  return pathname === basePath || pathname.startsWith(`${basePath}/`);
}

function getReturnRoute(state: unknown, currentPath: string): string | null {
  if (!state || typeof state !== 'object' || !('from' in state)) return null;
  const from = state.from;
  if (
    typeof from !== 'string' ||
    !from.startsWith('/') ||
    from.startsWith('//') ||
    from.includes('\\') ||
    from === currentPath
  ) {
    return null;
  }
  return from;
}

export function resolveRouteNavigation(
  location: RouteLocation,
  breadcrumb?: unknown,
  learningContext?: LearningNavigationContext
): RouteNavigation {
  const { pathname, search, state } = location;
  const returnRoute = getReturnRoute(state, `${pathname}${search}`);
  const dashboardCrumb: BreadcrumbItem = { label: 'Dashboard', to: '/dashboard' };
  const roadmapsCrumb: BreadcrumbItem = { label: 'My Roadmaps', to: '/dashboard?view=roadmaps' };

  if (pathname === '/dashboard' && new URLSearchParams(search).get('view') === 'roadmaps') {
    const roadmapMode = new URLSearchParams(search).get('mode');
    const roadmapListLabel =
      roadmapMode === 'academic'
        ? 'Academic Roadmaps'
        : roadmapMode === 'skill'
          ? 'Skill Roadmaps'
          : 'My Roadmaps';
    return {
      backTo: '/dashboard',
      backLabel: 'Dashboard',
      backIconOnly: true,
      breadcrumbs: [dashboardCrumb, { label: roadmapListLabel }],
    };
  }
  if (pathname === '/dashboard') {
    return { backTo: null, backLabel: 'Back', breadcrumbs: [{ label: 'Dashboard' }] };
  }
  if (pathname === '/create-roadmap') {
    return {
      backTo: '/dashboard',
      backLabel: 'Dashboard',
      backIconOnly: true,
      breadcrumbs: [dashboardCrumb, { label: 'Create Roadmap' }],
    };
  }
  if (pathname === '/create-roadmap/skill' || pathname === '/create-roadmap/syllabus') {
    const label = pathname.endsWith('/skill') ? 'Skill Roadmap' : 'Academic Roadmap';
    return {
      backTo: '/create-roadmap',
      backLabel: 'Create Roadmap',
      backIconOnly: true,
      breadcrumbs: [
        dashboardCrumb,
        { label: 'Create Roadmap', to: '/create-roadmap' },
        { label },
      ],
    };
  }
  if (pathname === '/create-roadmap/templates') {
    return {
      backTo: '/create-roadmap',
      backLabel: 'Create Roadmap',
      backIconOnly: true,
      breadcrumbs: [
        dashboardCrumb,
        { label: 'Create Roadmap', to: '/create-roadmap' },
        { label: 'Template Library' },
      ],
    };
  }
  if (pathname === '/profile') {
    return {
      backTo: '/dashboard',
      backLabel: 'Dashboard',
      breadcrumbs: [{ label: 'Profile' }],
    };
  }
  if (pathname === '/assistant') {
    const roadmapId = new URLSearchParams(search).get('roadmapId');
    return {
      backTo: returnRoute ?? (roadmapId ? `/roadmaps/${roadmapId}` : '/dashboard'),
      backLabel: roadmapId ? 'Roadmap Details' : 'Dashboard',
      breadcrumbs: [
        dashboardCrumb,
        ...(roadmapId ? [roadmapsCrumb, { label: 'Roadmap Details', to: `/roadmaps/${roadmapId}` }] : []),
        { label: 'AI Tutor' },
      ],
    };
  }

  const assessmentMatch = pathname.match(/^\/roadmaps\/([^/]+)\/topics\/([^/]+)\/assessment$/);
  if (assessmentMatch) {
    const [, roadmapId, topicId] = assessmentMatch;
    const suppliedLabels =
      typeof breadcrumb === 'string'
        ? breadcrumb.split('/').map((part) => part.trim()).filter(Boolean)
        : [];
    const topicLabel =
      suppliedLabels.length > 1 ? suppliedLabels[suppliedLabels.length - 2] : 'Topic';
    const roadmapLabel =
      suppliedLabels.length > 2 ? suppliedLabels[0] : 'Roadmap Details';
    return {
      backTo: returnRoute ?? `/roadmaps/${roadmapId}/topics/${topicId}`,
      backLabel: 'Study Material',
      backIconOnly: true,
      breadcrumbs: [
        roadmapsCrumb,
        { label: roadmapLabel, to: `/roadmaps/${roadmapId}` },
        { label: topicLabel, to: `/roadmaps/${roadmapId}/topics/${topicId}` },
        { label: 'Assessment' },
      ],
    };
  }

  const topicMatch = pathname.match(
    /^\/roadmaps\/([^/]+)\/topics\/([^/]+)(?:\/subtopics\/([^/]+))?$/
  );
  if (topicMatch) {
    const [, roadmapId, topicId, subtopicId] = topicMatch;
    const suppliedLabels =
      typeof breadcrumb === 'string'
        ? breadcrumb.split('/').map((part) => part.trim()).filter(Boolean)
        : [];
    const roadmapLabel = suppliedLabels[0] || 'Roadmap Details';
    const topicLabel = suppliedLabels[1] || 'Topic';
    const backLabel = returnRoute?.startsWith('/dashboard?view=roadmaps')
      ? 'My Roadmaps'
      : returnRoute?.startsWith('/dashboard')
        ? 'Dashboard'
        : returnRoute?.endsWith('/assessment')
          ? 'Assessment'
          : 'Roadmap Details';
    const breadcrumbs = learningContext
      ? [
          roadmapsCrumb,
          { label: learningContext.roadmap.title, to: `/roadmaps/${roadmapId}` },
          {
            label: learningContext.topic.title,
            ...(learningContext.activeSubtopicTitle ? { to: `/roadmaps/${roadmapId}/topics/${topicId}` } : {}),
          },
          ...(learningContext.activeSubtopicTitle
            ? [{ label: learningContext.activeSubtopicTitle }]
            : []),
        ]
      : [
          roadmapsCrumb,
          { label: roadmapLabel, to: `/roadmaps/${roadmapId}` },
          { label: topicLabel, to: `/roadmaps/${roadmapId}/topics/${topicId}` },
          ...(subtopicId && suppliedLabels[2] ? [{ label: suppliedLabels[2] }] : []),
        ];
    return {
      backTo: returnRoute ?? `/roadmaps/${roadmapId}`,
      backLabel,
      backIconOnly: true,
      breadcrumbs,
    };
  }

  const roadmapMatch = pathname.match(/^\/roadmaps\/([^/]+)$/);
  if (roadmapMatch) {
    const suppliedLabels =
      typeof breadcrumb === 'string'
        ? breadcrumb.split('/').map((part) => part.trim()).filter(Boolean)
        : [];
    const backLabel = returnRoute?.endsWith('/assessment')
      ? 'Assessment'
      : returnRoute?.startsWith('/create-roadmap')
        ? 'Create Roadmap'
        : returnRoute?.startsWith('/dashboard?view=roadmaps')
          ? 'My Roadmaps'
          : 'Dashboard';
    return {
      backTo: returnRoute ?? '/dashboard?view=roadmaps',
      backLabel,
      backIconOnly: true,
      breadcrumbs: [roadmapsCrumb, { label: suppliedLabels[suppliedLabels.length - 1] || 'Roadmap Details' }],
    };
  }

  if (pathname === '/admin') {
    return { backTo: null, backLabel: 'Back', breadcrumbs: [{ label: 'Admin Console' }, { label: 'Overview' }] };
  }
  if (pathname.startsWith('/admin/')) {
    const labels: Record<string, string> = {
      '/admin/users': 'Users',
      '/admin/templates': 'Roadmap Templates',
      '/admin/resources': 'Resources',
      '/admin/topics': 'Topic Catalog',
      '/admin/reports': 'Reported Issues',
    };
    const label = labels[pathname] || 'Admin';
    return {
      backTo: '/admin',
      backLabel: 'Admin Overview',
      breadcrumbs: [{ label: 'Admin Console', to: '/admin' }, { label }],
    };
  }

  return {
    backTo: null,
    backLabel: 'Back',
    breadcrumbs: typeof breadcrumb === 'string' ? [{ label: breadcrumb }] : [],
  };
}
