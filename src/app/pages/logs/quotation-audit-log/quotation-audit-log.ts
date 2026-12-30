import { Component, OnInit, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { QuotationAuditLog } from '../../../core/models/quotation.model';
import { QuotationService } from '../../../core/services/quotation.service';

@Component({
  selector: 'app-quotation-audit-log',
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    FormsModule,
    RouterLink,
    TableModule,
    InputTextModule,
  ],
  templateUrl: './quotation-audit-log.html',
  styleUrl: './quotation-audit-log.scss',
})
export class QuotationAuditLogPage implements OnInit {
  logs = signal<QuotationAuditLog[]>([]);
  loading = signal(false);
  searchTerm = '';

  filteredLogs(): QuotationAuditLog[] {
    const q = this.searchTerm.trim().toLowerCase();
    const rows = this.logs();
    if (!q) return rows;
    return rows.filter((row) =>
      [
        row.quotation_name,
        row.item_name,
        row.user_name,
        row.action,
        row.item_type,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }

  constructor(private quotationService: QuotationService) {}

  ngOnInit(): void {
    this.loading.set(true);
    this.quotationService.getAllAuditLogs().subscribe({
      next: (rows) => {
        this.logs.set(rows ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.logs.set([]);
        this.loading.set(false);
      },
    });
  }

  actionLabel(action: string): string {
    if (action === 'created') return 'Creado';
    if (action === 'deleted') return 'Eliminado';
    if (action === 'recalculated') return 'Precios actualizados';
    if (action === 'price_changed') return 'Precio de línea actualizado';
    if (action === 'updated') return 'Actualizado';
    return action;
  }
}
