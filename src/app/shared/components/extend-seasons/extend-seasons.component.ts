import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { Subscription } from 'rxjs';
import { SeasonExtension, SeasonGrade } from '../../../core/models/season-extension.model';
import {
  SeasonExtensionService,
  SeasonExtensionTarget,
} from '../../../core/services/season-extension.service';
import { apiErrorSummary } from '../../../core/utils/form-validation.util';

/** Botón y vista previa para copiar las temporadas a los próximos 2 años. */
@Component({
  selector: 'app-extend-seasons',
  standalone: true,
  imports: [
    CurrencyPipe, DatePipe, FormsModule, ButtonModule, CheckboxModule,
    DialogModule, SkeletonModule, TagModule, TooltipModule,
  ],
  template: `
    <span
      [pTooltip]="disabled() ? 'Agregue al menos una temporada para poder copiarla' : 'Copia las temporadas a los próximos 2 años'"
      tooltipPosition="bottom"
    >
      <p-button
        label="Generar próximos 2 años"
        icon="pi pi-copy"
        [outlined]="true"
        [disabled]="disabled()"
        (onClick)="open()"
      />
    </span>

    <p-dialog
      header="Generar temporadas de los próximos 2 años"
      [visible]="visible()"
      (visibleChange)="visible.set($event)"
      [modal]="true"
      [draggable]="false"
      [style]="{ width: 'min(560px, 96vw)' }"
    >
      @if (plan(); as p) {
        <div class="body">
          @if (target() === 'vehicles' && p.new_count > 0) {
            <p class="hint">Las temporadas nuevas conservan los mismos precios netos.</p>
          }

          <div class="years">
            @for (y of p.years; track y.year) {
              <section class="year">
                <header>
                  <strong>{{ y.year }}</strong>
                  <span class="hint">
                    @if (y.exists) {
                      Ya tiene temporadas, se conserva igual
                    } @else if (y.items.length > 0) {
                      Copia de {{ y.source_year }}
                    } @else if (y.source_year === null) {
                      No hay temporadas anteriores para copiar
                    } @else {
                      No se pudo copiar desde {{ y.source_year }}
                    }
                  </span>
                </header>
                @if (y.items.length > 0) {
                  <ul class="list">
                    @for (item of y.items; track item.start_date + item.end_date) {
                      <li>
                        <p-tag [value]="gradeLabels()[item.grade]" [severity]="severity[item.grade]" />
                        <span class="dates">
                          {{ item.start_date | date: 'dd/MM/yyyy' }} → {{ item.end_date | date: 'dd/MM/yyyy' }}
                          @if (item.net_daily_price !== null) {
                            <small>
                              Diario {{ item.net_daily_price | currency: 'USD' : 'symbol' : '1.2-2' }}
                              · Semanal {{ item.net_weekly_price | currency: 'USD' : 'symbol' : '1.2-2' }}
                            </small>
                          }
                        </span>
                      </li>
                    }
                  </ul>
                }
              </section>
            }
          </div>

          @if (p.skipped_count > 0) {
            <p class="warn">
              {{ p.skipped_count === 1 ? 'Se omitió 1 temporada' : 'Se omitieron ' + p.skipped_count + ' temporadas' }}
              por chocar con fechas ocupadas, durar más de un año o tener fechas no válidas.
            </p>
          }

          @if (p.room_rates_count > 0) {
            <div class="rates">
              <label for="extend-seasons-rates">
                <p-checkbox
                  inputId="extend-seasons-rates"
                  [binary]="true"
                  [ngModel]="includeRates()"
                  (ngModelChange)="includeRates.set(!!$event)"
                  [disabled]="saving()"
                />
                <span>Copiar también {{ p.room_rates_count }} {{ p.room_rates_count === 1 ? 'tarifa anual' : 'tarifas anuales' }} de habitaciones</span>
              </label>
              <p class="hint">
                Para cada habitación, copia sus tarifas más recientes solo a los años
                que aún no tienen tarifas.
              </p>
            </div>
          }
        </div>
      } @else if (loading()) {
        <p-skeleton height="220px" />
      }

      <ng-template pTemplate="footer">
        <p-button label="Cancelar" [text]="true" (onClick)="visible.set(false)" />
        <p-button
          [label]="confirmLabel()"
          icon="pi pi-check"
          [loading]="saving()"
          [disabled]="loading() || !canConfirm()"
          (onClick)="confirm()"
        />
      </ng-template>
    </p-dialog>
  `,
  styles: `
    .body, .years { display: flex; flex-direction: column; gap: 0.85rem; }
    .years { max-height: 55vh; overflow-y: auto; }
    .year { border: 1px solid var(--p-content-border-color); border-radius: 6px; flex-shrink: 0; }
    .year header { display: flex; align-items: baseline; gap: 0.75rem; padding: 0.6rem 0.75rem; }
    .hint { margin: 0; font-size: 0.85rem; color: var(--p-text-muted-color); }
    .warn { margin: 0; font-size: 0.85rem; color: #b45309; }
    .list { list-style: none; margin: 0; padding: 0; }
    .list li {
      display: grid; grid-template-columns: 7.5rem 1fr; align-items: center;
      gap: 0.75rem; padding: 0.5rem 0.75rem;
      border-top: 1px solid var(--p-content-border-color);
    }
    .list p-tag { justify-self: start; }
    .dates { display: flex; flex-direction: column; font-variant-numeric: tabular-nums; }
    .dates small { font-size: 0.8rem; color: var(--p-text-muted-color); }
    .rates { display: flex; flex-direction: column; gap: 0.35rem; }
    .rates label { display: flex; align-items: center; gap: 0.5rem; cursor: pointer; }
  `,
})
export class ExtendSeasonsComponent {
  private service = inject(SeasonExtensionService);
  private messages = inject(MessageService);
  private request?: Subscription;

  target = input.required<SeasonExtensionTarget>();
  entityId = input.required<string>();
  gradeLabels = input.required<Record<string, string>>();
  disabled = input(false);
  extended = output<SeasonExtension>();

  readonly severity: Record<SeasonGrade, 'danger' | 'warn' | 'success'> = {
    high: 'danger', medium: 'warn', low: 'success',
  };

  visible = signal(false);
  loading = signal(false);
  saving = signal(false);
  includeRates = signal(false);
  plan = signal<SeasonExtension | null>(null);

  private ratesToCopy = computed(() =>
    this.includeRates() ? (this.plan()?.room_rates_count ?? 0) : 0,
  );
  canConfirm = computed(() => (this.plan()?.new_count ?? 0) + this.ratesToCopy() > 0);
  confirmLabel = computed(() => {
    const count = this.plan()?.new_count ?? 0;
    if (count > 0) return `Agregar ${count} ${count === 1 ? 'temporada' : 'temporadas'}`;
    return this.ratesToCopy() > 0 ? 'Copiar tarifas' : 'Agregar';
  });

  open() {
    this.plan.set(null);
    this.includeRates.set(false);
    this.visible.set(true);
    this.load();
  }

  private load() {
    this.request?.unsubscribe();
    this.loading.set(true);
    this.request = this.service.preview(this.target(), this.entityId()).subscribe({
      next: (plan) => {
        this.plan.set(plan);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.visible.set(false);
        this.messages.add({
          severity: 'error',
          summary: apiErrorSummary(err, 'No se pudieron calcular las temporadas'),
        });
      },
    });
  }

  confirm() {
    const plan = this.plan();
    if (!plan || this.saving() || !this.canConfirm()) return;
    this.saving.set(true);
    this.service
      .apply(this.target(), this.entityId(), { include_room_rates: this.ratesToCopy() > 0 })
      .subscribe({
        next: (result) => {
          this.saving.set(false);
          this.visible.set(false);
          this.messages.add({ severity: 'success', summary: this.summary(result) });
          this.extended.emit(result);
        },
        error: (err) => {
          this.saving.set(false);
          this.messages.add({
            severity: 'error',
            summary: apiErrorSummary(err, 'No se pudieron generar las temporadas'),
          });
        },
      });
  }

  private summary(result: SeasonExtension): string {
    const parts: string[] = [];
    const n = result.new_count;
    const r = result.room_rates_created;
    if (n > 0) parts.push(n === 1 ? '1 temporada agregada' : `${n} temporadas agregadas`);
    if (r > 0) parts.push(r === 1 ? '1 tarifa copiada' : `${r} tarifas copiadas`);
    return parts.join(' y ') || 'No había temporadas nuevas que agregar';
  }
}
