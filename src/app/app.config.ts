import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { registerLocaleData } from '@angular/common';
import fr from '@angular/common/locales/fr';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  PreloadAllModules,
  TitleStrategy,
  provideRouter,
  withComponentInputBinding,
  withPreloading,
} from '@angular/router';
import { fr_FR, provideNzI18n } from 'ng-zorro-antd/i18n';
import { routes } from './app.routes';
import { API_BASE_URL } from './core/config/api-base-url.token';
import { AppTitleStrategy } from './core/config/app-title.strategy';
import { errorInterceptor } from './core/http/error.interceptor';

registerLocaleData(fr);

/**
 * Préfixe de l'API relatif au chemin de l'app : `/api` à la racine, `/sporthub/api` derrière la passerelle.
 * Le chemin vient de `<base href>`, fixé au build par APP_BASE_PATH.
 */
function apiBaseUrl(): string {
  return `${new URL(document.baseURI).pathname}api`;
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), withPreloading(PreloadAllModules)),
    provideHttpClient(withFetch(), withInterceptors([errorInterceptor])),
    provideNzI18n(fr_FR),
    { provide: API_BASE_URL, useFactory: apiBaseUrl },
    { provide: TitleStrategy, useClass: AppTitleStrategy },
  ],
};
