import { Component, DestroyRef, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ProductContentService, httpErrorText } from '../../../core/services/product-content.service';

@Component({
  selector: 'app-activity-skip-routes-form',
  standalone: true,
  imports: [ToastModule],
  providers: [MessageService],
  templateUrl: './activity-skip-routes-form.html',
  styleUrls: ['../content-shared.scss'],
})
export class ActivitySkipRoutesForm {
  private readonly content = inject(ProductContentService);
  private readonly messages = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);
  readonly entityId = input.required<string>();
  readonly skipRoutes = input(false);
  readonly saved = output<boolean>();

  readonly checked = signal(false);
  readonly saving = signal(false);
  private loadedKey = '';

  constructor() {
    effect(() => {
      const key = `${this.entityId()}|${this.skipRoutes()}`;
      if (key === this.loadedKey) return;
      this.loadedKey = key;
      this.checked.set(this.skipRoutes());
    });
  }

  toggle(event: Event): void {
    const next = (event.target as HTMLInputElement).checked;
    if (this.saving()) return;
    this.checked.set(next);
    this.saving.set(true);
    this.content
      .saveActivitySkipRoutes(this.entityId(), next)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (detail) => {
          this.saving.set(false);
          this.checked.set(detail.skip_routes);
          this.messages.add({ severity: 'success', summary: 'Preferencia guardada' });
          this.saved.emit(detail.skip_routes);
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.checked.set(this.skipRoutes());
          this.messages.add({
            severity: 'error',
            summary: 'No se pudo guardar',
            detail: httpErrorText(err),
          });
        },
      });
  }
}
