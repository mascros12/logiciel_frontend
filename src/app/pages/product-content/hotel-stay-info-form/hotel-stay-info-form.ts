import { Component, DestroyRef, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { ProductContentService, httpErrorText } from '../../../core/services/product-content.service';
import { applyRichMark } from '../../../core/utils/rich-text';
import { RichText } from '../../carnet/rich-text/rich-text';

@Component({
  selector: 'app-hotel-stay-info-form',
  standalone: true,
  imports: [FormsModule, ButtonModule, TextareaModule, ToastModule, RichText],
  providers: [MessageService],
  templateUrl: './hotel-stay-info-form.html',
  styleUrls: ['../content-shared.scss'],
})
export class HotelStayInfoForm {
  private readonly content = inject(ProductContentService);
  private readonly messages = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);
  readonly entityId = input.required<string>();
  readonly arrival = input<string | null>(null);
  readonly departure = input<string | null>(null);
  readonly saved = output<{ arrival_info: string | null; departure_info: string | null }>();

  readonly arrivalDraft = signal('');
  readonly departureDraft = signal('');
  readonly saving = signal(false);
  private loadedKey = '';

  constructor() {
    effect(() => {
      const key = `${this.entityId()}|${this.arrival() ?? ''}|${this.departure() ?? ''}`;
      if (key === this.loadedKey) return;
      this.loadedKey = key;
      this.arrivalDraft.set(this.arrival() ?? '');
      this.departureDraft.set(this.departure() ?? '');
    });
  }

  changed(): boolean {
    return this.arrivalDraft() !== (this.arrival() ?? '')
      || this.departureDraft() !== (this.departure() ?? '');
  }

  format(
    area: HTMLTextAreaElement,
    kind: 'bold' | 'underline' | 'red' | 'purple',
    field: 'arrival' | 'departure',
  ): void {
    const next = applyRichMark(
      area.value,
      area.selectionStart ?? area.value.length,
      area.selectionEnd ?? area.value.length,
      kind,
    );
    if (field === 'arrival') this.arrivalDraft.set(next.value);
    else this.departureDraft.set(next.value);
    queueMicrotask(() => {
      area.focus();
      area.setSelectionRange(next.caret, next.caret);
    });
  }

  save(): void {
    if (this.saving() || !this.changed()) return;
    this.saving.set(true);
    this.content
      .saveHotelStayInfo(this.entityId(), {
        arrival_info: this.arrivalDraft().trim() || null,
        departure_info: this.departureDraft().trim() || null,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (detail) => {
          this.saving.set(false);
          this.messages.add({ severity: 'success', summary: 'Información guardada' });
          this.saved.emit({
            arrival_info: detail.arrival_info,
            departure_info: detail.departure_info,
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
