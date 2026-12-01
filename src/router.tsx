import { createHashRouter } from 'react-router-dom';
import { HomePage } from './views/HomePage';
import { NotFoundPage } from './views/NotFoundPage';

export const router = createHashRouter([
  { path: '/', element: <HomePage /> },
  { path: '/for/:slug', element: <HomePage /> },
  { path: '/work/:slug', lazy: () => import('./views/CaseStudyPage').then((module) => ({ Component: module.CaseStudyPage })) },
  { path: '/resume/:slug?', lazy: () => import('./views/ResumePage').then((module) => ({ Component: module.ResumePage })) },
  { path: '/admin/*', lazy: () => import('./admin/AdminPage') },
  { path: '*', element: <NotFoundPage /> },
]);
