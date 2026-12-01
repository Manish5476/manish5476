import { createHashRouter } from 'react-router-dom';
import { HomePage } from './views/HomePage';
import { NotFoundPage } from './views/NotFoundPage';

export const router = createHashRouter([
  { path: '/', element: <HomePage /> },
  { path: '/for/:slug', element: <HomePage /> },
  { path: '/blog', lazy: () => import('./views/BlogIndexPage').then((module) => ({ Component: module.BlogIndexPage })) },
  { path: '/work', lazy: () => import('./views/ProjectIndexPage').then((module) => ({ Component: module.ProjectIndexPage })) },
  { path: '/work/:slug', lazy: () => import('./views/CaseStudyPage').then((module) => ({ Component: module.CaseStudyPage })) },
  { path: '/blog/:slug', lazy: () => import('./views/BlogPostPage').then((module) => ({ Component: module.BlogPostPage })) },
  { path: '/resume/:slug?', lazy: () => import('./views/ResumePage').then((module) => ({ Component: module.ResumePage })) },
  { path: '/admin/*', lazy: () => import('./admin/AdminPage') },
  { path: '*', element: <NotFoundPage /> },
]);
