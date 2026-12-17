import { Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { ActivityService } from '../../../core/services/activity.service';
import { ProductContentService, httpErrorText } from '../../../core/services/product-content.service';
import {
  ActivityContentDetail,
  ActivityExtraRouteView,
  ActivitySequenceMember,
} from '../../../core/models/product-content.model';

interface SequenceRow {
  activityId: string;
  name: string;
  position: number;
}

interface ExtraRow {
  title: string;
  instructions: string;
}

@Component({
  selector: 'app-activity-travel-form',
  standalone: true,
  imports: [
    FormsModule,
    ButtonModule,
    CheckboxModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    TextareaModule,
    ToastModule,
  ],
  providers: [MessageService],
  templateUrl: './activity-travel-form.html',
  styleUrls: ['../content-shared.scss', './activity-travel-form.scss'],
})
export class ActivityTravelForm {
  private readonly content = inject(ProductContentService);
  private readonly activities = inject(ActivityService);
  private readonly messages = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  readonly entityId = input.required<string>();
  readonly activityName = input('');
  readonly isLodging = input(false);
  readonly sequence = input<ActivitySequenceMember[]>([]);
  readonly extraRoutes = input<ActivityExtraRouteView[]>([]);
  readonly saved = output<ActivityContentDetail>();

  readonly lodging = signal(false);
  readonly rows = signal<SequenceRow[]>([]);
  readonly extras = signal<ExtraRow[]>([]);
  readonly catalog = signal<{ id: string; name: string }[]>([]);
  readonly pickId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly choices = computed(() => {
    const used = new Set(this.rows().map((row) => row.activityId));
    return this.catalog()
      .filter((item) => item.id !== this.entityId() && !used.has(item.id))
      .sort((left, right) => left.name.localeCompare(right.name, 'es'));
  });
  private loadedKey = '';

  constructor() {
    effect(() => {
      const key = JSON.stringify({
        id: this.entityId(),
        lodging: this.isLodging(),
        sequence: this.sequence(),
        extras: this.extraRoutes(),
      });
      if (key === this.loadedKey) return;
      this.loadedKey = key;
      this.lodging.set(this.isLodging());
      this.rows.set(this.initialRows());
      this.extras.set(
        this.extraRoutes().map((item) => ({
          title: item.title,
          instructions: item.instructions,
        })),
      );
    });
    this.activities
      .getAll(1, 1000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.catalog.set(
            page.items.map((item) => ({
              id: item.id,
              name: item.name_es?.trim() || item.name,
            })),
          );
        },
      });
  }

  addLinked(): void {
    const id = this.pickId();
    const chosen = this.catalog().find((item) => item.id === id);
    if (!chosen) return;
    const next = this.rows().length + 1;
    this.rows.set([...this.rows(), { activityId: chosen.id, name: chosen.name, position: next }]);
    this.pickId.set(null);
  }

  setPosition(index: number, raw: number | null): void {
    if (raw == null || !Number.isFinite(raw)) return;
    this.rows.update((rows) =>
      rows.map((row, current) => (current === index ? { ...row, position: raw } : row)),
    );
  }

  removeLinked(index: number): void {
    if (this.rows()[index]?.activityId === this.entityId()) return;
    this.rows.update((rows) => rows.filter((_, current) => current !== index));
  }

  addExtra(): void {
    this.extras.update((rows) => [...rows, { title: '', instructions: '' }]);
  }

  setExtra(index: number, field: 'title' | 'instructions', value: string): void {
    this.extras.update((rows) =>
      rows.map((row, current) => (current === index ? { ...row, [field]: value } : row)),
    );
  }

  removeExtra(index: number): void {
    this.extras.update((rows) => rows.filter((_, current) => current !== index));
  }

  save(): void {
    if (this.saving()) return;
    const extras = this.extras().map((row) => ({
      title: row.title.trim(),
      instructions: row.instructions.trim(),
    }));
    if (extras.some((row) => !row.title)) {
      this.messages.add({
        severity: 'warn',
        summary: 'Cada trayecto extra necesita un título',
      });
      return;
    }
    const sequence = [...this.rows()].sort((left, right) => left.position - right.position || 0);
    this.saving.set(true);
    this.content
      .saveActivityTravel(this.entityId(), {
        is_lodging: this.lodging(),
        sequence: sequence.map((row) => row.activityId),
        extra_routes: extras,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (detail) => {
          this.saving.set(false);
          this.messages.add({ severity: 'success', summary: 'Preferencias guardadas' });
          this.saved.emit(detail);
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.messages.add({
            severity: 'error',
            summary: 'No se pudo guardar',
            detail: httpErrorText(err),
          });
        },
      });
  }

  private initialRows(): SequenceRow[] {
    const saved = this.sequence();
    if (saved.length) {
      return saved.map((item) => ({
        activityId: item.activity_id,
        name: item.activity_id === this.entityId() ? this.activityName() || item.name : item.name,
        position: item.position,
      }));
    }
    return [{ activityId: this.entityId(), name: this.activityName() || 'Esta actividad', position: 1 }];
  }
}
