import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { of } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { SkeletonModule } from 'primeng/skeleton';
import { TooltipModule } from 'primeng/tooltip';
import { RichTextPipe } from '../../../core/pipes/rich-text.pipe';
import { ProductContentService, httpErrorText } from '../../../core/services/product-content.service';
import {
  ActivityContentDetail,
  VehicleContentDetail,
} from '../../../core/models/product-content.model';
import {
  categoryLabel,
  coordinateText,
  missingFieldsLabel,
  provinceLabel,
  visibleEnrichmentStatus,
} from '../../../core/utils/product-content-labels';
import { ContentEditor } from '../content-editor/content-editor';
import { ContentEnrichAction } from '../content-enrich-action/content-enrich-action';
import { CatalogContactForm, CatalogContactSaved } from '../catalog-contact-form/catalog-contact-form';
import { ActivitySkipRoutesForm } from '../activity-skip-routes-form/activity-skip-routes-form';
import { ActivityTravelForm } from '../activity-travel-form/activity-travel-form';
import { CarnetNotesForm } from '../carnet-notes-form/carnet-notes-form';
import { TrajetNameForm } from '../trajet-name-form/trajet-name-form';

type CatalogKind = 'activities' | 'vehicles';

@Component({
  selector: 'app-catalog-content-page',
  standalone: true,
  imports: [
    RouterLink,
    SkeletonModule,
    TooltipModule,
    RichTextPipe,
    ContentEditor,
    ContentEnrichAction,
    CatalogContactForm,
    ActivitySkipRoutesForm,
    ActivityTravelForm,
    CarnetNotesForm,
    TrajetNameForm,
  ],
  templateUrl: './catalog-content-page.html',
  styleUrls: ['../content-shared.scss'],
})
export class CatalogContentPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(ProductContentService);
  private readonly destroyRef = inject(DestroyRef);

  readonly kind = this.route.snapshot.data['kind'] as CatalogKind;
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly activity = signal<ActivityContentDetail | null>(null);
  readonly vehicle = signal<VehicleContentDetail | null>(null);

  readonly listLink = this.kind === 'activities' ? '/contenido/actividades' : '/contenido/vehiculos';
  readonly listLabel = this.kind === 'activities' ? 'Volver a actividades' : 'Volver a vehículos';

  ngOnInit(): void {
    if (this.kind === 'activities') {
      this.route.paramMap.pipe(
        switchMap((params) => this.loadActivity(params.get('id'))),
        takeUntilDestroyed(this.destroyRef),
      ).subscribe((detail) => {
        this.activity.set(detail);
        this.loading.set(false);
      });
      return;
    }
    this.route.paramMap.pipe(
      switchMap((params) => this.loadVehicle(params.get('id'))),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((detail) => {
      this.vehicle.set(detail);
      this.loading.set(false);
    });
  }

  private loadActivity(id: string | null) {
    this.loading.set(true);
    this.error.set(null);
    this.activity.set(null);
    if (!id) {
      this.error.set('Actividad no encontrada');
      return of<ActivityContentDetail | null>(null);
    }
    return this.service.getActivity(id).pipe(
      catchError((err: unknown) => {
        this.error.set(httpErrorText(err));
        return of<ActivityContentDetail | null>(null);
      }),
    );
  }

  private loadVehicle(id: string | null) {
    this.loading.set(true);
    this.error.set(null);
    this.vehicle.set(null);
    if (!id) {
      this.error.set('Vehículo no encontrado');
      return of<VehicleContentDetail | null>(null);
    }
    return this.service.getVehicle(id).pipe(
      catchError((err: unknown) => {
        this.error.set(httpErrorText(err));
        return of<VehicleContentDetail | null>(null);
      }),
    );
  }

  province(value: string | null): string {
    return provinceLabel(value);
  }

  category(kind: 'activity' | 'vehicle', value: string | null): string {
    return categoryLabel(kind, value);
  }

  coordinates(latitude: string | null, longitude: string | null): string | null {
    return coordinateText(latitude, longitude);
  }

  enrichmentStatus(item: ActivityContentDetail | VehicleContentDetail): string | null {
    return visibleEnrichmentStatus(item);
  }

  missingTip(fields: string[]): string {
    return `Falta: ${missingFieldsLabel(fields)}`;
  }

  onContactSaved(detail: CatalogContactSaved): void {
    this.activity.update((current) => current ? { ...current, ...detail } : current);
  }

  onNotesSaved(notes: string | null): void {
    this.activity.update((current) => current ? { ...current, carnet_notes: notes } : current);
  }

  onSkipRoutesSaved(skipRoutes: boolean): void {
    this.activity.update((current) => current ? { ...current, skip_routes: skipRoutes } : current);
  }

  onTravelSaved(detail: ActivityContentDetail): void {
    this.activity.update((current) => current ? {
      ...current,
      is_lodging: detail.is_lodging,
      sequence: detail.sequence,
      extra_routes: detail.extra_routes,
    } : current);
  }

  onTrajetSaved(name: string | null): void {
    this.vehicle.update((current) => current ? { ...current, trajet_name: name } : current);
  }

  refresh(): void {
    if (this.kind === 'activities') {
      const current = this.activity();
      if (!current) return;
      this.service.getActivity(current.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((fresh) => {
        if (fresh) this.activity.set({ ...current, ...fresh, content: current.content });
      });
      return;
    }
    const current = this.vehicle();
    if (!current) return;
    this.service.getVehicle(current.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((fresh) => {
      if (fresh) this.vehicle.set({ ...current, ...fresh, content: current.content });
    });
  }
}
