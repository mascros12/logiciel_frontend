import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';
import { devUserGuard } from './core/auth/dev-user.guard';
import { carnetUnsavedGuard } from './pages/carnet/carnet-editor/carnet-unsaved.guard';

export const routes: Routes = [
  {
    path: 'c/:token',
    title: 'Carnet de route',
    loadComponent: () =>
      import('./pages/carnet/carnet-public/carnet-public').then(m => m.CarnetPublic)
  },
  {
    path: 'login',
    title: 'Logiciel - Inicio de sesión',
    loadComponent: () =>
      import('./pages/login/login').then(m => m.Login)
  },
  {
    path: '',
    loadComponent: () =>
      import('./layout/layout').then(m => m.Layout),
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'cotizaciones', pathMatch: 'full' },
      {
        path: 'dashboard',
        title: 'Logiciel - Panel administrativo',
        canActivate: [authGuard],
        data: { roles: ['admin'] },
        loadComponent: () =>
          import('./pages/dashboard/admin-dashboard/admin-dashboard')
            .then(m => m.AdminDashboard)
      },
      {
        path: 'cotizaciones',
        title: 'Logiciel - Cotizaciones',
        loadComponent: () =>
          import('./pages/quotations/quotation-list/quotation-list')
            .then(m => m.QuotationList)
      },
      {
        path: 'cotizaciones/:quotationId/carnet/:carnetId',
        title: 'Logiciel - Carnet de Route',
        canActivate: [authGuard],
        canDeactivate: [carnetUnsavedGuard],
        data: { roles: ['admin', 'operaciones'] },
        loadComponent: () =>
          import('./pages/carnet/carnet-editor/carnet-editor')
            .then(m => m.CarnetEditor)
      },
      {
        path: 'cotizaciones/:id',
        title: 'Logiciel - Cotización',
        canDeactivate: [carnetUnsavedGuard],
        loadComponent: () =>
          import('./pages/quotations/quotation-detail/quotation-detail')
            .then(m => m.QuotationDetail)
      },
      {
        path: 'actividades',
        title: 'Logiciel - Actividades',
        loadComponent: () =>
          import('./pages/activities/activity-list/activity-list')
            .then(m => m.ActivityList)
      },
      {
        path: 'vehiculos',
        title: 'Logiciel - Vehículos',
        loadComponent: () =>
          import('./pages/vehicles/vehicle-list/vehicle-list')
            .then(m => m.VehicleList)
      },
      {
        path: 'vehiculos/:id',
        title: 'Logiciel - Vehículo',
        canActivate: [authGuard],
        data: { roles: ['admin', 'admin_proveedores'] },
        loadComponent: () =>
          import('./pages/vehicles/vehicle-detail/vehicle-detail')
            .then(m => m.VehicleDetail)
      },
      {
        path: 'hoteles',
        title: 'Logiciel - Hoteles',
        loadComponent: () =>
          import('./pages/hotels/hotel-list/hotel-list')
            .then(m => m.HotelList)
      },
      {
        path: 'hoteles/:id',
        title: 'Logiciel - Hotel',
        loadComponent: () =>
          import('./pages/hotels/hotel-detail/hotel-detail')
            .then(m => m.HotelDetail)
      },
      {
        path: 'contactos',
        title: 'Logiciel - Contactos',
        loadComponent: () =>
          import('./pages/contacts/contact-list/contact-list')
            .then(m => m.ContactList)
      },
      {
        path: 'usuarios',
        title: 'Logiciel - Usuarios',
        canActivate: [authGuard],
        data: { roles: ['admin'] },
        loadComponent: () =>
          import('./pages/users/user-list/user-list')
            .then(m => m.UserList)
      },
      {
        path: 'logs',
        title: 'Logiciel - Logs de cotización',
        canActivate: [devUserGuard],
        loadComponent: () =>
          import('./pages/logs/quotation-audit-log/quotation-audit-log')
            .then(m => m.QuotationAuditLogPage)
      },
      {
        path: 'configuraciones/generales',
        title: 'Logiciel - Configuración general',
        canActivate: [authGuard],
        data: { roles: ['admin'] },
        loadComponent: () =>
          import('./pages/settings/general/general-settings')
            .then(m => m.GeneralSettings)
      },
      {
        path: 'configuraciones/zonas',
        title: 'Logiciel - Zonas',
        canActivate: [authGuard],
        data: { roles: ['admin', 'operaciones'] },
        loadComponent: () =>
          import('./pages/settings/zones/zone-list/zone-list')
            .then(m => m.ZoneList)
      },
      {
        path: 'configuraciones/trayectos',
        title: 'Logiciel - Trayectos',
        canActivate: [authGuard],
        data: { roles: ['admin', 'operaciones'] },
        loadComponent: () =>
          import('./pages/settings/travel-routes/travel-route-list')
            .then(m => m.TravelRouteListPage)
      },
      {
        path: 'configuraciones/recomendaciones',
        title: 'Logiciel - Recomendaciones regionales',
        canActivate: [authGuard],
        data: { roles: ['admin', 'operaciones'] },
        loadComponent: () =>
          import('./pages/settings/regional-recommendations/regional-recommendation-list')
            .then(m => m.RegionalRecommendationListPage)
      },
      {
        path: 'configuraciones/plantillas-carnet',
        title: 'Logiciel - Plantillas del Carnet',
        canActivate: [authGuard],
        data: { roles: ['admin', 'operaciones'] },
        loadComponent: () =>
          import('./pages/settings/carnet-templates/carnet-templates')
            .then(m => m.CarnetTemplates)
      },
      {
        path: 'configuraciones/proveedores',
        title: 'Logiciel - Proveedores',
        canActivate: [authGuard],
        data: { roles: ['admin', 'operaciones'] },
        loadComponent: () =>
          import('./pages/settings/providers/provider-list/provider-list')
            .then(m => m.ProviderList)
      },
      {
        path: 'contenido',
        title: 'Logiciel - Contenido',
        canActivate: [authGuard],
        data: { roles: ['admin', 'operaciones'] },
        loadComponent: () =>
          import('./pages/product-content/content-shell/content-shell')
            .then(m => m.ContentShell),
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'hoteles' },
          {
            path: 'hoteles',
            title: 'Logiciel - Contenido de hoteles',
            data: { kind: 'hotels' },
            loadComponent: () =>
              import('./pages/product-content/content-list/content-list')
                .then(m => m.ContentList)
          },
          {
            path: 'hoteles/:id',
            title: 'Logiciel - Contenido del hotel',
            loadComponent: () =>
              import('./pages/product-content/hotel-content-page/hotel-content-page')
                .then(m => m.HotelContentPage)
          },
          {
            path: 'habitaciones/:id',
            title: 'Logiciel - Contenido de la habitación',
            loadComponent: () =>
              import('./pages/product-content/room-content-page/room-content-page')
                .then(m => m.RoomContentPage)
          },
          {
            path: 'actividades',
            title: 'Logiciel - Contenido de actividades',
            data: { kind: 'activities' },
            loadComponent: () =>
              import('./pages/product-content/content-list/content-list')
                .then(m => m.ContentList)
          },
          {
            path: 'actividades/:id',
            title: 'Logiciel - Contenido de la actividad',
            data: { kind: 'activities' },
            loadComponent: () =>
              import('./pages/product-content/catalog-content-page/catalog-content-page')
                .then(m => m.CatalogContentPage)
          },
          {
            path: 'vehiculos',
            title: 'Logiciel - Contenido de vehículos',
            data: { kind: 'vehicles' },
            loadComponent: () =>
              import('./pages/product-content/content-list/content-list')
                .then(m => m.ContentList)
          },
          {
            path: 'vehiculos/:id',
            title: 'Logiciel - Contenido del vehículo',
            data: { kind: 'vehicles' },
            loadComponent: () =>
              import('./pages/product-content/catalog-content-page/catalog-content-page')
                .then(m => m.CatalogContentPage)
          },
        ]
      },
    ]
  },
  { path: '**', redirectTo: '' }
];