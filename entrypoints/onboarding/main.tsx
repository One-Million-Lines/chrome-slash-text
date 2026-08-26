import React from 'react';
import ReactDOM from 'react-dom/client';
import '@/src/assets/tailwind.css';
import { t } from '@/src/utils/i18n';
import { Onboarding } from './Onboarding';

document.title = t('onboardingPageTitle');

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Onboarding />
  </React.StrictMode>,
);
