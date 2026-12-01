import type { PortfolioContent } from '../types';
import type { ThemeTokens } from '../lib/theme';

const seedThemeTokens: ThemeTokens = {
  light: {
    bg: '#f4f3ee', ink: '#181a20', ink2: '#535862', ink3: '#7d828b',
    accent: '#128d7e', accentInk: '#181a20', surface: '#ffffff', surfaceSolid: '#ffffff',
  },
  dark: {
    bg: '#111315', ink: '#f2f1ec', ink2: '#b4b8c0', ink3: '#858b96',
    accent: '#50c8b7', accentInk: '#f2f1ec', surface: '#191c21', surfaceSolid: '#191c21',
  },
};

export const seedContent: PortfolioContent = {
  config: {
    active_theme_id: 'seed-studio-light',
    active_persona_id: 'seed-engineer',
    full_name: 'Manish',
    role_title: 'Full-Stack & Mobile Developer · Cloud Architecture · AI',
    location: null,
    email: null,
    availability: 'Building thoughtful software',
    links: {
      github: 'https://github.com/manish5476',
    },
  },
  personas: [
    {
      id: 'seed-engineer',
      theme_id: null,
      slug: 'engineer',
      label: 'Engineer',
      headline: 'I build software with care.',
      subheadline: 'Full-stack, mobile, and cloud engineering.',
      bio: 'I build scalable applications, polished mobile experiences, and reliable cloud infrastructure.',
      pinned_project_slugs: ['tripsplit', 'apex-infinity'],
      section_order: ['proof', 'work', 'about', 'skills', 'blog'],
      is_published: true,
      is_unlisted: false,
      expires_at: null,
    },
  ],
  themes: [
    { id: 'seed-studio-light', name: 'Studio Light', slug: 'studio-light', layout: 'spatial', tokens: seedThemeTokens },
    { id: 'seed-studio-dark', name: 'Studio Dark', slug: 'studio-dark', layout: 'spatial', tokens: seedThemeTokens },
  ],
  projects: [
    {
      id: 'seed-tripsplit',
      slug: 'tripsplit',
      title: 'TripSplit',
      tagline: 'Travel expense splitting and personal finance.',
      kind: 'project',
      tier: 'flagship',
      status: 'in_development',
      role: null,
      category: 'Product',
      year: null,
      tech_stack: [],
      metrics: [],
      cover_url: null,
      case_study_md: null,
      live_url: null,
      repo_url: null,
      is_visible: true,
      sort_order: 0,
    },
    {
      id: 'seed-apex-infinity',
      slug: 'apex-infinity',
      title: 'Apex Infinity',
      tagline: 'A multi-tenant ERP, CRM, HRMS, and e-commerce platform for connected business operations.',
      kind: 'project',
      tier: 'flagship',
      status: 'live',
      role: 'Full-stack developer — Angular architecture, ERP modules, RBAC, real-time features, storefront CMS, and deployment.',
      category: 'ERP & E-Commerce Platform',
      year: 2025,
      team_size: null,
      users_count: null,
      tech_stack: [
        'Angular',
        'TypeScript',
        'RxJS',
        'PrimeNG',
        'TailwindCSS',
        'AG Grid',
        'Chart.js',
        'Socket.io',
        'MongoDB',
        'Express',
        'Electron',
        'Vercel',
      ],
      metrics: [
        { label: 'Angular major version', value: '21' },
        { label: 'Documented storefront sections', value: '39' },
        { label: 'Application modules', value: '22+' },
        { label: 'Deployment modes', value: 'Development, QA, Production' },
        { label: 'Desktop support', value: 'Electron 41' },
      ],
      cover_url: null,
      gallery_urls: [],
      case_study_md: `## Problem

Businesses often manage inventory, sales, customers, HR, finances, and online storefronts through separate tools. Apex Infinity brings these areas into one organization-scoped platform.

## My Role

I developed the Angular application architecture and implemented ERP modules, authentication and role-based access, analytics, real-time communication, the storefront CMS, Electron support, and deployment configuration.

## Approach

- Built with Angular standalone components and lazy-loaded feature routes.
- Separated public storefront, authentication, delivery, analytics, administration, and protected ERP areas.
- Used route guards and permission checks for organization-specific access.
- Organized features by domain, including sales, inventory, purchase, customer, HRMS, notes, and logistics.
- Added shared grids, forms, dialogs, services, theme libraries, and REST/Socket.io integrations.

## Key Features

- Accounting, transactions, payments, invoices, EMI, and profit analytics
- Products, inventory, stock transfers, purchases, suppliers, and sales
- Customer CRM and branch management
- HRMS, attendance, geofencing, shifts, leaves, and holidays
- Analytics dashboards and chart visualizations
- Real-time team chat and notifications
- Rich-text notes and meeting management
- Dynamic multi-tenant storefront and administration CMS
- Electron desktop application support

## Challenges

A major challenge was coordinating route access, permissions, organization context, and UI visibility across many modules. I addressed this with reusable guards, permission constants, directives, and reactive permission signals.

The dynamic storefront also required backend-configured content to map into frontend components. I implemented section registries, schema-to-form mapping, validation, and dynamic section rendering.

## Outcome

Apex Infinity provides a broad, modular ERP and storefront implementation for organization-scoped business operations. Its source includes protected ERP modules, storefront publishing, analytics, collaboration, HR operations, and desktop packaging.`,
      architecture_md: `## Architecture

- **Frontend:** Angular 21 SPA with SSR
- **Desktop:** Electron 41
- **Backend:** Node.js and Express REST API
- **Database:** MongoDB with Mongoose
- **Real-time:** Socket.io
- **Media:** Cloudinary
- **Hosting:** Vercel for the frontend

## Data Flow

1. Angular services call environment-specific REST API URLs.
2. Authentication uses backend-provided JWT state.
3. Route guards verify login and route permissions.
4. Organization context determines available data and modules.
5. Socket.io provides chat, notifications, presence, and permission updates.
6. Storefront routes resolve content using an organization slug.

## Design Decisions

- Domain modules separate ERP, storefront, HRMS, logistics, analytics, and delivery concerns.
- Lazy-loaded routes limit the initial root route surface.
- Shared grids and filter components provide consistent CRUD experiences.
- Dynamic storefront section registries allow CMS-configured page composition.`,
      retrospective_md: `## What Went Well

Domain-focused modules and shared UI patterns supported a wide range of business workflows, while the storefront section registry enabled CMS-driven page composition.

## What I Would Improve

- Add end-to-end coverage for organization-scoped access and permission changes.
- Strengthen API contract validation between the Angular application and backend.
- Document deployment configuration and environment-specific data flows.

## Lessons

Multi-tenant permissions need consistent enforcement across data, routes, and UI. CMS-driven systems also benefit from explicit section schemas and validation.`,
      live_url: null,
      repo_url: 'https://github.com/Manish5476/Apex-Infinity',
      is_visible: true,
      sort_order: 1,
    },
  ],
  experiences: [],
  skills: [
    { id: 'typescript', name: 'TypeScript', category: 'Development', sort_order: 0 },
    { id: 'javascript', name: 'JavaScript', category: 'Development', sort_order: 1 },
    { id: 'react', name: 'React', category: 'Development', sort_order: 2 },
    { id: 'react-native', name: 'React Native', category: 'Development', sort_order: 3 },
    { id: 'node', name: 'Node.js', category: 'Development', sort_order: 4 },
    { id: 'oci', name: 'Oracle Cloud', category: 'Cloud & tools', sort_order: 5 },
    { id: 'linux', name: 'Linux', category: 'Cloud & tools', sort_order: 6 },
    { id: 'git', name: 'Git', category: 'Cloud & tools', sort_order: 7 },
  ],
  education: [],
  certifications: [],
  testimonials: [],
  blogPosts: [],
};
