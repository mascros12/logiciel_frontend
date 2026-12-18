import { Component, DestroyRef, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { ProductContentService, httpErrorText } from '../../../core/services/product-content.service';

export type LodgingNoteDay = 'arrival' | 'intermediate' | 'departure';

const DAYS: LodgingNoteDay[] = ['arrival', 'intermediate', 'departure'];

@Component({
  selector: 'app-hotel-lodging-note-form',
  standalone: true,
  imports: [FormsModule, ButtonModule, CheckboxModule, TextareaModule, ToastModule],
  providers: [MessageService],
  templateUrl: './hotel-lodging-note-form.html',
  styleUrls: ['../content-shared.scss', './hotel-lodging-note-form.scss'],
})
export class HotelLodgingNoteForm {
  private readonly content = inject(ProductContentService);
  private readonly messages = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);
  readonly entityId = input.required<string>();
  readonly note = input<string | null>(null);
  readonly days = input<string[]>([]);
  readonly saved = output<{ lodging_note: string | null; lodging_note_days: string[] }>();

  readonly draft = signal('');
  readonly selected = signal<LodgingNoteDay[]>([]);
  readonly saving = signal(false);
  private loadedKey = '';

  constructor() {
    effect(() => {
      const key = `${this.entityId()}|${this.note() ?? ''}|${this.days().join(',')}`;
      if (key === this.loadedKey) return;
      this.loadedKey = key;
      this.draft.set(this.note() ?? '');
      this.selected.set(DAYS.filter((day) => this.days().includes(day)));
    });
  }

  has(day: LodgingNoteDay): boolean {
    return this.selected().includes(day);
  }

  all(): boolean {
    return DAYS.every((day) => this.selected().includes(day));
  }

  toggle(day: LodgingNoteDay, on: boolean): void {
    const next = new Set(this.selected());
    if (on) next.add(day);
    else next.delete(day);
    this.selected.set(DAYS.filter((item) => next.has(item)));
  }

  setAll(on: boolean): void {
    this.selected.set(on ? [...DAYS] : []);
  }

  changed(): boolean {
    return this.draft().trim() !== (this.note() ?? '').trim()
      || this.selected().join(',') !== DAYS.filter((day) => this.days().includes(day)).join(',');
  }

  save(): void {
    if (this.saving() || !this.changed()) return;
    this.saving.set(true);
    this.content
      .saveHotelLodgingNote(this.entityId(), {
        lodging_note: this.draft().trim() || null,
        lodging_note_days: this.selected(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (detail) => {
          this.saving.set(false);
          this.messages.add({ severity: 'success', summary: 'Instrucciones guardadas' });
          this.saved.emit({
            lodging_note: detail.lodging_note,
            lodging_note_days: detail.lodging_note_days,
          });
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
}
